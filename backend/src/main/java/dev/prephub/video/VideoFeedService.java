package dev.prephub.video;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The "Shorts" video feed: public videos from English-teaching YouTube channels, shown with YouTube's own
 * embedded player (the videos stay on YouTube; we only list them and link back to the channel).
 * <p>
 * Without a key, each channel's public RSS feed gives its 15 newest videos. With YOUTUBE_API_KEY set, the
 * whole upload history is listed (up to app.videos.max-per-channel each), which makes the feed effectively endless.
 * The list is rebuilt every 6 hours on a background thread and held as an immutable snapshot, so requests
 * never wait on YouTube and many threads can read it at once.
 */
@Service
public class VideoFeedService {

    private static final Logger log = LoggerFactory.getLogger(VideoFeedService.class);
    private static final Pattern CHANNEL_ID = Pattern.compile("\"(?:channelId|externalId)\":\"(UC[\\w-]{22})\"");
    private static final Pattern VIDEO_ID = Pattern.compile("[\\w-]{11}");

    public record Video(String id, String title, String channel, String channelUrl, Instant published) {
    }

    public record Page(List<Video> items, int page, boolean hasMore, int total) {
    }

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NORMAL).build();
    private final ObjectMapper json;
    private final List<String> channels;
    private final String apiKey;
    private final int maxPerChannel;
    private final Map<String, String> handleCache = new ConcurrentHashMap<>();
    private volatile List<Video> snapshot = List.of();

    public VideoFeedService(ObjectMapper json,
                            @Value("${app.videos.channels}") List<String> channels,
                            @Value("${app.videos.youtube-api-key:}") String apiKey,
                            @Value("${app.videos.max-per-channel:300}") int maxPerChannel) {
        this.json = json;
        this.channels = channels.stream().map(String::strip).filter(s -> !s.isEmpty()).toList();
        this.apiKey = apiKey == null ? "" : apiKey.strip();
        this.maxPerChannel = Math.max(15, maxPerChannel);
    }

    /**
     * A page of the feed in a stable random order for this seed (so pages don't repeat while scrolling),
     * mixing channels instead of showing one channel's videos in a row.
     */
    public Page page(long seed, int page, int size) {
        List<Video> all = snapshot;
        if (all.isEmpty()) return new Page(List.of(), page, false, 0);
        List<Video> order = new ArrayList<>(all);
        Collections.shuffle(order, new Random(seed));
        int from = Math.max(0, page) * size;
        if (from >= order.size()) return new Page(List.of(), page, false, order.size());
        int to = Math.min(order.size(), from + size);
        return new Page(List.copyOf(order.subList(from, to)), page, to < order.size(), order.size());
    }

    @Scheduled(initialDelayString = "PT5S", fixedDelayString = "PT6H")
    public void refresh() {
        Map<String, Video> byId = new LinkedHashMap<>();
        for (String ch : channels) {
            try {
                String id = ch.startsWith("@") ? resolveHandle(ch) : ch;
                if (id == null) {
                    log.warn("Video feed: could not find channel {}", ch);
                    continue;
                }
                List<Video> videos = apiKey.isEmpty() ? fromRss(id) : fromApi(id);
                videos.forEach(v -> byId.putIfAbsent(v.id(), v));
            } catch (Exception e) {
                log.warn("Video feed: channel {} failed: {}", ch, e.toString());
            }
        }
        if (!byId.isEmpty()) {
            snapshot = List.copyOf(byId.values());
            log.info("Video feed: {} videos from {} channels", byId.size(), channels.size());
        }
    }

    // ---- YouTube sources

    private List<Video> fromRss(String channelId) throws Exception {
        String xml = get("https://www.youtube.com/feeds/videos.xml?channel_id=" + enc(channelId));
        var f = DocumentBuilderFactory.newInstance();
        f.setNamespaceAware(true);
        f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);   // no XXE
        var doc = f.newDocumentBuilder().parse(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)));
        String channel = text((Element) doc.getDocumentElement(), "title");
        List<Video> out = new ArrayList<>();
        NodeList entries = doc.getElementsByTagNameNS("*", "entry");
        for (int i = 0; i < entries.getLength(); i++) {
            Element e = (Element) entries.item(i);
            String vid = text(e, "videoId");
            if (vid == null || !VIDEO_ID.matcher(vid).matches()) continue;
            String published = text(e, "published");
            out.add(new Video(vid, text(e, "title"), channel, "https://www.youtube.com/channel/" + channelId,
                    published == null ? Instant.EPOCH : Instant.parse(published)));
        }
        return out;
    }

    /** Whole upload history via the Data API ("UU…" uploads playlist), 50 per request. */
    private List<Video> fromApi(String channelId) throws Exception {
        String playlist = "UU" + channelId.substring(2);
        List<Video> out = new ArrayList<>();
        String token = "";
        while (out.size() < maxPerChannel) {
            JsonNode n = json.readTree(get("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId="
                    + enc(playlist) + "&key=" + enc(apiKey) + (token.isEmpty() ? "" : "&pageToken=" + enc(token))));
            for (JsonNode item : n.path("items")) {
                JsonNode s = item.path("snippet");
                String vid = s.path("resourceId").path("videoId").asText("");
                String title = s.path("title").asText("");
                if (!VIDEO_ID.matcher(vid).matches() || title.equals("Private video") || title.equals("Deleted video")) continue;
                out.add(new Video(vid, title, s.path("channelTitle").asText(""), "https://www.youtube.com/channel/" + channelId,
                        Instant.parse(s.path("publishedAt").asText("1970-01-01T00:00:00Z"))));
            }
            token = n.path("nextPageToken").asText("");
            if (token.isEmpty()) break;
        }
        return out;
    }

    private String resolveHandle(String handle) {
        return handleCache.computeIfAbsent(handle, h -> {
            try {
                Matcher m = CHANNEL_ID.matcher(get("https://www.youtube.com/" + h));
                return m.find() ? m.group(1) : null;
            } catch (Exception e) {
                return null;
            }
        });
    }

    private String get(String url) throws Exception {
        HttpResponse<String> res = http.send(HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(15))
                .header("Accept-Language", "en").GET().build(), HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() != 200) throw new IllegalStateException("HTTP " + res.statusCode());
        return res.body();
    }

    private static String text(Element parent, String local) {
        NodeList l = parent.getElementsByTagNameNS("*", local);
        return l.getLength() == 0 ? null : l.item(0).getTextContent();
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}
