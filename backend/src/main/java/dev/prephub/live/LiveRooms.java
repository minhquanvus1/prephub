package dev.prephub.live;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketSession;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * Kahoot-style live quiz rooms. A teacher hosts a quiz pack and gets a 6-digit PIN; students join from
 * their phones (no account needed), answer against the clock and see the leaderboard after each question.
 * <p>
 * Concurrency: every room is guarded by its own monitor, so hundreds of rooms run in parallel and answers
 * in one room are applied one at a time. The question timer runs on one shared scheduler thread.
 * Rooms live in memory on the instance that created them (games last minutes, so this is fine; with
 * several instances, route /ws by PIN or use sticky sessions).
 */
@Component
public class LiveRooms {

    public static final int MAX_ROOMS = 2000;
    public static final int MAX_PLAYERS = 300;
    public static final int MAX_QUESTIONS = 60;

    public record Question(String q, List<String> options, int answer, String explain) {
    }

    enum Phase { LOBBY, QUESTION, REVEAL, ENDED }

    static final class Player {
        final String token = UUID.randomUUID().toString();
        final String name;
        volatile WebSocketSession socket;
        int score;
        int streak;
        int correct;
        Integer choice;      // this question
        long answeredMs;
        int lastGain;

        Player(String name, WebSocketSession socket) {
            this.name = name;
            this.socket = socket;
        }
    }

    final class Room {
        final String pin;
        final long hostUserId;
        final String title;
        final List<Question> questions;
        final int seconds;
        volatile WebSocketSession host;
        final Map<String, Player> players = new LinkedHashMap<>();   // by token
        Phase phase = Phase.LOBBY;
        int index = -1;
        long questionStartedAt;
        ScheduledFuture<?> timer;
        Instant lastActivity = Instant.now();

        Room(String pin, long hostUserId, String title, List<Question> questions, int seconds, WebSocketSession host) {
            this.pin = pin;
            this.hostUserId = hostUserId;
            this.title = title;
            this.questions = questions;
            this.seconds = seconds;
            this.host = host;
        }

        // ---- host actions ----

        synchronized void start() {
            if (phase == Phase.LOBBY || phase == Phase.REVEAL) nextQuestion();
        }

        synchronized void next() {
            if (phase == Phase.QUESTION) reveal();
            else if (phase == Phase.REVEAL) {
                if (index + 1 >= questions.size()) end();
                else nextQuestion();
            } else if (phase == Phase.LOBBY) nextQuestion();
        }

        synchronized boolean kick(String name) {
            var it = players.values().iterator();
            while (it.hasNext()) {
                Player p = it.next();
                if (p.name.equalsIgnoreCase(name)) {
                    it.remove();
                    hub.sendJson(p.socket, Map.of("type", "kicked"));
                    lobby();
                    return true;
                }
            }
            return false;
        }

        // ---- player actions ----

        synchronized Player join(String rawName, WebSocketSession socket) {
            if (phase == Phase.ENDED) throw new LiveError("This game has finished.");
            if (players.size() >= MAX_PLAYERS) throw new LiveError("This room is full.");
            String base = cleanName(rawName);
            String name = base;
            for (int n = 2; nameTaken(name); n++) name = base + " " + n;
            Player p = new Player(name, socket);
            players.put(p.token, p);
            touch();
            lobby();
            return p;
        }

        synchronized Player rejoin(String token, WebSocketSession socket) {
            Player p = players.get(token);
            if (p == null) throw new LiveError("Your place in this game has gone. Join again with the PIN.");
            p.socket = socket;
            return p;
        }

        synchronized void answer(String token, int questionIndex, int choice) {
            Player p = players.get(token);
            if (p == null || phase != Phase.QUESTION || questionIndex != index || p.choice != null) return;
            Question q = questions.get(index);
            if (choice < 0 || choice >= q.options().size()) return;
            long elapsed = System.currentTimeMillis() - questionStartedAt;
            if (elapsed > seconds * 1000L + 750) return;   // small allowance for network delay
            p.choice = choice;
            p.answeredMs = elapsed;
            touch();
            hub.sendJson(p.socket, Map.of("type", "answer-ack", "index", index));
            long answered = players.values().stream().filter(x -> x.choice != null).count();
            hub.sendJson(host, Map.of("type", "progress", "answered", answered, "players", players.size()));
            if (answered == players.size()) reveal();      // everyone answered: no need to wait
        }

        // ---- state machine ----

        private void nextQuestion() {
            index++;
            phase = Phase.QUESTION;
            questionStartedAt = System.currentTimeMillis();
            for (Player p : players.values()) p.choice = null;
            Question q = questions.get(index);
            Map<String, Object> msg = new LinkedHashMap<>();
            msg.put("type", "question");
            msg.put("index", index);
            msg.put("total", questions.size());
            msg.put("q", q.q());
            msg.put("options", q.options());
            msg.put("seconds", seconds);
            msg.put("endsAt", questionStartedAt + seconds * 1000L);
            String text = hub.write(msg);
            LiveHub.send(host, text);
            for (Player p : players.values()) LiveHub.send(p.socket, text);
            cancelTimer();
            final int expected = index;
            timer = scheduler.schedule(() -> {
                synchronized (this) {
                    if (phase == Phase.QUESTION && index == expected) reveal();
                }
            }, seconds * 1000L + 800, TimeUnit.MILLISECONDS);
            touch();
        }

        private void reveal() {
            cancelTimer();
            phase = Phase.REVEAL;
            Question q = questions.get(index);
            int[] counts = new int[q.options().size()];
            for (Player p : players.values()) {
                p.lastGain = 0;
                if (p.choice == null) {
                    p.streak = 0;
                    continue;
                }
                counts[p.choice]++;
                if (p.choice == q.answer()) {
                    // Kahoot-style: 500–1000 for speed, plus up to +500 for a streak.
                    double t = Math.min(1.0, p.answeredMs / (seconds * 1000.0));
                    p.streak++;
                    p.correct++;
                    p.lastGain = (int) Math.round(1000 * (1 - t / 2)) + Math.min(500, 100 * (p.streak - 1));
                    p.score += p.lastGain;
                } else {
                    p.streak = 0;
                }
            }
            List<Player> ranked = ranked();
            List<Map<String, Object>> top = board(ranked, 5);
            boolean last = index + 1 >= questions.size();
            Map<String, Object> hostMsg = new LinkedHashMap<>();
            hostMsg.put("type", "reveal");
            hostMsg.put("index", index);
            hostMsg.put("answer", q.answer());
            hostMsg.put("explain", q.explain() == null ? "" : q.explain());
            hostMsg.put("counts", counts);
            hostMsg.put("leaderboard", top);
            hostMsg.put("last", last);
            hub.sendJson(host, hostMsg);
            for (int i = 0; i < ranked.size(); i++) {
                Player p = ranked.get(i);
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("type", "reveal");
                m.put("index", index);
                m.put("answer", q.answer());
                m.put("options", q.options());
                m.put("explain", q.explain() == null ? "" : q.explain());
                m.put("correct", p.choice != null && p.choice == q.answer());
                m.put("answered", p.choice != null);
                m.put("gained", p.lastGain);
                m.put("score", p.score);
                m.put("streak", p.streak);
                m.put("rank", i + 1);
                m.put("players", ranked.size());
                m.put("last", last);
                hub.sendJson(p.socket, m);
            }
            touch();
        }

        private void end() {
            cancelTimer();
            phase = Phase.ENDED;
            List<Player> ranked = ranked();
            List<Map<String, Object>> top = board(ranked, 10);
            hub.sendJson(host, Map.of("type", "end", "leaderboard", top, "questions", questions.size()));
            for (int i = 0; i < ranked.size(); i++) {
                Player p = ranked.get(i);
                hub.sendJson(p.socket, Map.of("type", "end", "leaderboard", top, "rank", i + 1, "score", p.score,
                        "correct", p.correct, "questions", questions.size(), "players", ranked.size()));
            }
            touch();
        }

        synchronized void close(String reason) {
            cancelTimer();
            phase = Phase.ENDED;
            for (Player p : players.values()) hub.sendJson(p.socket, Map.of("type", "closed", "reason", reason));
            rooms.remove(pin, this);
        }

        synchronized Map<String, Object> snapshotFor(Player p) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("type", "state");
            m.put("phase", phase.name());
            m.put("title", title);
            m.put("pin", pin);
            m.put("name", p == null ? "" : p.name);
            m.put("score", p == null ? 0 : p.score);
            m.put("players", players.size());
            if (phase == Phase.QUESTION) {
                Question q = questions.get(index);
                m.put("question", Map.of("index", index, "total", questions.size(), "q", q.q(), "options", q.options(),
                        "seconds", seconds, "endsAt", questionStartedAt + seconds * 1000L, "answered", p != null && p.choice != null));
            }
            return m;
        }

        synchronized void lobby() {
            hub.sendJson(host, Map.of("type", "lobby", "players", players.values().stream().map(x -> x.name).toList()));
        }

        private boolean nameTaken(String name) {
            return players.values().stream().anyMatch(p -> p.name.equalsIgnoreCase(name));
        }

        private List<Player> ranked() {
            List<Player> list = new ArrayList<>(players.values());
            list.sort(Comparator.comparingInt((Player p) -> -p.score).thenComparing(p -> p.name));
            return list;
        }

        private List<Map<String, Object>> board(List<Player> ranked, int n) {
            List<Map<String, Object>> out = new ArrayList<>();
            for (int i = 0; i < Math.min(n, ranked.size()); i++) {
                Player p = ranked.get(i);
                out.add(Map.of("rank", i + 1, "name", p.name, "score", p.score, "streak", p.streak));
            }
            return out;
        }

        private void cancelTimer() {
            if (timer != null) timer.cancel(false);
            timer = null;
        }

        private void touch() {
            lastActivity = Instant.now();
        }
    }

    static final class LiveError extends RuntimeException {
        LiveError(String message) {
            super(message, null, false, false);
        }
    }

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(Thread.ofPlatform().name("live-timer").daemon().factory());
    private final SecureRandom random = new SecureRandom();
    private final LiveHub hub;

    public LiveRooms(LiveHub hub) {
        this.hub = hub;
    }

    Room create(long hostUserId, String title, List<Question> questions, int seconds, WebSocketSession host) {
        if (rooms.size() >= MAX_ROOMS) throw new LiveError("Too many live games are running right now. Please try again in a few minutes.");
        long mine = rooms.values().stream().filter(r -> r.hostUserId == hostUserId && r.phase != Phase.ENDED).count();
        if (mine >= 3) throw new LiveError("You already have 3 live games open. End one first.");
        for (int attempt = 0; attempt < 50; attempt++) {
            String pin = String.valueOf(100000 + random.nextInt(900000));
            Room room = new Room(pin, hostUserId, title, questions, seconds, host);
            if (rooms.putIfAbsent(pin, room) == null) return room;
        }
        throw new LiveError("Could not create a room. Please try again.");
    }

    Room get(String pin) {
        Room r = pin == null ? null : rooms.get(pin.trim());
        if (r == null) throw new LiveError("No game with that PIN. Check the number on the teacher's screen.");
        return r;
    }

    @jakarta.annotation.PreDestroy
    void shutdown() {
        scheduler.shutdownNow();
    }

    public int activeRooms() {
        return rooms.size();
    }

    /** Removes finished or abandoned rooms. */
    @Scheduled(fixedDelayString = "PT1M")
    public void sweep() {
        Instant now = Instant.now();
        for (Room r : rooms.values()) {
            Duration idle = Duration.between(r.lastActivity, now);
            boolean hostGone = r.host == null || !r.host.isOpen();
            if ((r.phase == Phase.ENDED && idle.toMinutes() >= 10) || idle.toHours() >= 2 || (hostGone && idle.toMinutes() >= 3)) {
                r.close(hostGone ? "The teacher left the game." : "This game has ended.");
            }
        }
    }

    static String cleanName(String raw) {
        String s = raw == null ? "" : raw.replaceAll("[\\p{Cntrl}<>]", "").trim().replaceAll("\\s+", " ");
        if (s.length() > 20) s = s.substring(0, 20).trim();
        if (s.isEmpty()) throw new LiveError("Please enter a nickname.");
        return s;
    }
}
