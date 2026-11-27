package dev.prephub.dictation;

import dev.prephub.common.Errors;
import dev.prephub.config.CacheConfig;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import dev.prephub.dictation.DictationSourceRepository.Source;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Dictation and shadowing exercises, built from published content: Listening scripts (dialogue, line by line)
 * and Reading passages (sentence by sentence). The browser reads each sentence aloud.
 */
@Service
public class DictationService {

    public record Sentence(String speaker, String text) {
    }

    public record DictationSummary(long id, String title, String examTitle, String source, int sentenceCount, String level) {
    }

    public record DictationDetail(long id, String title, String examTitle, String examSlug, String source, List<Sentence> sentences) {
    }

    private static final Pattern SPEAKER = Pattern.compile("^([A-Z][\\w .'-]{0,30}):\\s+(.*)$");
    private static final Pattern SENTENCE_END = Pattern.compile("(?<=[.!?])\\s+(?=[A-Z0-9“\"'])");

    private final DictationSourceRepository sources;

    public DictationService(DictationSourceRepository sources) {
        this.sources = sources;
    }

    /** Cached: parsing every script on each request would be wasted work at peak traffic. */
    @Cacheable(cacheNames = CacheConfig.DICTATION_LIST, key = "'all'")
    @Transactional(readOnly = true)
    public List<DictationSummary> list() {
        List<DictationSummary> out = sources.findAllSources().stream().map(r -> {
            List<Sentence> s = sentences(r);
            double avgWords = s.stream().mapToInt(x -> x.text().split("\\s+").length).average().orElse(0);
            String level = avgWords < 10 ? "Easy" : avgWords < 17 ? "Medium" : "Hard";
            return new DictationSummary(r.id(), r.title(), r.examTitle(), r.script() != null ? "LISTENING" : "READING", s.size(), level);
        }).filter(d -> d.sentenceCount() >= 3).toList();
        return out;
    }

    @Cacheable(cacheNames = CacheConfig.DICTATION, key = "#sectionId")
    @Transactional(readOnly = true)
    public DictationDetail detail(long sectionId) {
        Source r = sources.findSource(sectionId).orElseThrow(() -> Errors.notFound("Dictation"));
        return new DictationDetail(r.id(), r.title(), r.examTitle(), r.examSlug(),
                r.script() != null ? "LISTENING" : "READING", sentences(r));
    }

    static List<Sentence> sentences(Source r) {
        List<Sentence> out = new ArrayList<>();
        if (r.script() != null) {
            for (String line : r.script().split("\\R+")) {
                String l = line.strip();
                if (l.isEmpty()) continue;
                Matcher m = SPEAKER.matcher(l);
                String speaker = m.matches() ? m.group(1) : null;
                for (String s : SENTENCE_END.split(m.matches() ? m.group(2) : l)) addIfUseful(out, speaker, s);
            }
        } else {
            String text = r.passage()
                    .replaceAll("(?i)<h[1-6][^>]*>.*?</h[1-6]>", " ")   // drop the title
                    .replaceAll("(?i)<b>\\s*[A-H]\\s*</b>", " ")          // drop paragraph letters A, B, C…
                    .replaceAll("<[^>]+>", " ")
                    .replace("&nbsp;", " ").replace("&amp;", "&").replace("&#39;", "'").replace("&quot;", "\"")
                    .replaceAll("\\s+", " ").strip();
            for (String s : SENTENCE_END.split(text)) addIfUseful(out, null, s);
        }
        return out;
    }

    private static void addIfUseful(List<Sentence> out, String speaker, String s) {
        String t = s.strip();
        int words = t.isEmpty() ? 0 : t.split("\\s+").length;
        if (words >= 3 && words <= 35) out.add(new Sentence(speaker, t));
    }
}
