package dev.prephub.live;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.live.LiveRooms.LiveError;
import dev.prephub.live.LiveRooms.Player;
import dev.prephub.live.LiveRooms.Question;
import dev.prephub.live.LiveRooms.Room;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * One socket per browser tab at /ws. JSON messages with a "type":
 * <pre>
 *  → auth {token}                       (optional; signed-in users get live notifications and may host)
 *  → host {title, seconds, questions[]} ← hosted {pin}
 *  → join {pin, name}                   ← joined {pin, title, name, playerToken}
 *  → rejoin {pin, playerToken}          ← state {...}            (after a reconnect)
 *  → rehost {pin}                       ← state {...}
 *  → start / next / kick {name} / end   (host)
 *  → answer {index, choice}             (player)
 *  ← lobby, question, progress, answer-ack, reveal, end, closed, kicked, notification, error
 * </pre>
 * The JWT travels in the first message rather than the URL, so it never lands in access logs.
 */
@Component
public class LiveSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(LiveSocketHandler.class);
    private static final int MAX_MESSAGES_PER_10S = 60;

    private final LiveHub hub;
    private final LiveRooms rooms;
    private final JwtDecoder jwtDecoder;
    private final ObjectMapper json;
    private final Map<String, Conn> conns = new ConcurrentHashMap<>();

    /** Per-socket state; only touched from that socket's own messages (Spring delivers them one at a time). */
    static final class Conn {
        final WebSocketSession socket;
        Long userId;
        Room hosting;
        Room playing;
        String playerToken;
        long windowStart = System.currentTimeMillis();
        int messages;

        Conn(WebSocketSession socket) {
            this.socket = socket;
        }
    }

    public LiveSocketHandler(LiveHub hub, LiveRooms rooms, JwtDecoder jwtDecoder, ObjectMapper json) {
        this.hub = hub;
        this.rooms = rooms;
        this.jwtDecoder = jwtDecoder;
        this.json = json;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession raw) {
        // Thread-safe sends: the question timer, other players and notifications can all write to this socket.
        WebSocketSession s = new ConcurrentWebSocketSessionDecorator(raw, 5_000, 256 * 1024);
        conns.put(raw.getId(), new Conn(s));
    }

    @Override
    protected void handleTextMessage(WebSocketSession raw, TextMessage message) {
        Conn c = conns.get(raw.getId());
        if (c == null) return;
        if (tooChatty(c)) {
            close(c, CloseStatus.POLICY_VIOLATION);
            return;
        }
        try {
            JsonNode m = json.readTree(message.getPayload());
            String type = m.path("type").asText("");
            switch (type) {
                case "ping" -> hub.sendJson(c.socket, Map.of("type", "pong"));
                case "auth" -> auth(c, m.path("token").asText(null));
                case "host" -> host(c, m);
                case "rehost" -> rehost(c, m.path("pin").asText(null));
                case "join" -> join(c, m.path("pin").asText(null), m.path("name").asText(""));
                case "rejoin" -> rejoin(c, m.path("pin").asText(null), m.path("playerToken").asText(""));
                case "start" -> hosted(c).start();
                case "next" -> hosted(c).next();
                case "kick" -> hosted(c).kick(m.path("name").asText(""));
                case "end" -> {
                    hosted(c).close("The teacher ended the game.");
                    c.hosting = null;
                }
                case "answer" -> {
                    if (c.playing != null) c.playing.answer(c.playerToken, m.path("index").asInt(-1), m.path("choice").asInt(-1));
                }
                default -> error(c, "Unknown message.");
            }
        } catch (LiveError e) {
            error(c, e.getMessage());
        } catch (Exception e) {
            log.debug("Bad live message", e);
            error(c, "Something went wrong with that message.");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession raw, CloseStatus status) {
        Conn c = conns.remove(raw.getId());
        if (c == null) return;
        if (c.userId != null) hub.unregister(c.userId, c.socket);
        // Rooms keep the host/player slot for a few minutes so a dropped phone connection can rejoin.
        if (c.hosting != null) c.hosting.host = null;
    }

    // ---- handlers ----

    private void auth(Conn c, String token) {
        try {
            Jwt jwt = jwtDecoder.decode(token);
            long id = Long.parseLong(jwt.getSubject());
            if (c.userId != null && c.userId != id) hub.unregister(c.userId, c.socket);
            c.userId = id;
            hub.register(id, c.socket);
            hub.sendJson(c.socket, Map.of("type", "authed"));
        } catch (RuntimeException e) {   // expired, forged, missing…
            hub.sendJson(c.socket, Map.of("type", "auth-failed"));
        }
    }

    private void host(Conn c, JsonNode m) {
        if (c.userId == null) throw new LiveError("Please log in to host a live game.");
        String title = limit(m.path("title").asText("").replaceAll("[\\p{Cntrl}<>]", ""), 80);
        if (title.isBlank()) title = "Live quiz";
        int seconds = Math.max(5, Math.min(90, m.path("seconds").asInt(20)));
        List<Question> qs = new ArrayList<>();
        for (JsonNode q : m.path("questions")) {
            if (qs.size() >= LiveRooms.MAX_QUESTIONS) break;
            List<String> options = new ArrayList<>();
            for (JsonNode o : q.path("options")) if (options.size() < 6) options.add(limit(o.asText(""), 200));
            int answer = q.path("answer").asInt(-1);
            String text = limit(q.path("q").asText(""), 400);
            if (text.isBlank() || options.size() < 2 || answer < 0 || answer >= options.size()) continue;
            qs.add(new Question(text, List.copyOf(options), answer, limit(q.path("explain").asText(""), 400)));
        }
        if (qs.isEmpty()) throw new LiveError("This quiz has no valid questions.");
        Room room = rooms.create(c.userId, title, List.copyOf(qs), seconds, c.socket);
        c.hosting = room;
        hub.sendJson(c.socket, Map.of("type", "hosted", "pin", room.pin, "title", room.title, "total", qs.size(), "seconds", seconds));
        room.lobby();
    }

    private void rehost(Conn c, String pin) {
        if (c.userId == null) throw new LiveError("Please log in again.");
        Room room = rooms.get(pin);
        if (room.hostUserId != c.userId) throw new LiveError("Only the teacher who created this game can control it.");
        room.host = c.socket;
        c.hosting = room;
        Map<String, Object> state = new java.util.LinkedHashMap<>(room.snapshotFor(null));
        state.put("role", "host");
        hub.sendJson(c.socket, state);
        room.lobby();
    }

    private void join(Conn c, String pin, String name) {
        Room room = rooms.get(pin);
        Player p = room.join(name, c.socket);
        c.playing = room;
        c.playerToken = p.token;
        hub.sendJson(c.socket, Map.of("type", "joined", "pin", room.pin, "title", room.title, "name", p.name, "playerToken", p.token));
    }

    private void rejoin(Conn c, String pin, String token) {
        Room room = rooms.get(pin);
        Player p = room.rejoin(token, c.socket);
        c.playing = room;
        c.playerToken = p.token;
        hub.sendJson(c.socket, room.snapshotFor(p));
    }

    private Room hosted(Conn c) {
        if (c.hosting == null) throw new LiveError("You are not hosting a game.");
        return c.hosting;
    }

    // ---- helpers ----

    private boolean tooChatty(Conn c) {
        long now = System.currentTimeMillis();
        if (now - c.windowStart > 10_000) {
            c.windowStart = now;
            c.messages = 0;
        }
        return ++c.messages > MAX_MESSAGES_PER_10S;
    }

    private void error(Conn c, String message) {
        hub.sendJson(c.socket, Map.of("type", "error", "message", message));
    }

    private void close(Conn c, CloseStatus status) {
        try {
            c.socket.close(status);
        } catch (Exception ignored) {
            // already closed
        }
    }

    private static String limit(String s, int max) {
        s = s == null ? "" : s.strip();
        return s.length() <= max ? s : s.substring(0, max);
    }
}
