package dev.prephub.live;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Open sockets by signed-in user, for pushing notifications. Sessions are already wrapped in
 * ConcurrentWebSocketSessionDecorator, so many threads can send to the same socket safely.
 * Note: this map is per server instance. Running more than one API instance needs a shared channel
 * (Redis pub/sub) in front of sendToUser — see docs/DEPLOY.md.
 */
@Component
public class LiveHub {

    private static final Logger log = LoggerFactory.getLogger(LiveHub.class);
    /** A user rarely needs more than a few tabs; this bounds memory if a client misbehaves. */
    private static final int MAX_SOCKETS_PER_USER = 8;

    private final Map<Long, Set<WebSocketSession>> byUser = new ConcurrentHashMap<>();
    private final ObjectMapper json;

    public LiveHub(ObjectMapper json) {
        this.json = json;
    }

    boolean register(long userId, WebSocketSession s) {
        Set<WebSocketSession> set = byUser.computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet());
        if (set.size() >= MAX_SOCKETS_PER_USER) return false;
        set.add(s);
        return true;
    }

    void unregister(long userId, WebSocketSession s) {
        byUser.computeIfPresent(userId, (k, set) -> {
            set.remove(s);
            return set.isEmpty() ? null : set;
        });
    }

    public int onlineUsers() {
        return byUser.size();
    }

    public void sendToUser(long userId, Object payload) {
        Set<WebSocketSession> set = byUser.get(userId);
        if (set == null || set.isEmpty()) return;
        String text = write(payload);
        for (WebSocketSession s : set) send(s, text);
    }

    void sendJson(WebSocketSession s, Object payload) {
        send(s, write(payload));
    }

    String write(Object payload) {
        try {
            return json.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    static void send(WebSocketSession s, String text) {
        if (s == null || !s.isOpen()) return;
        try {
            s.sendMessage(new TextMessage(text));
        } catch (IOException | IllegalStateException e) {
            log.debug("Dropping message to closed socket {}", s.getId());
        }
    }
}
