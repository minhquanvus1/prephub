package dev.prephub.attempt;

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * "Times taken" counter per exam.
 * <p>
 * Doing {@code UPDATE exams SET attempt_count = attempt_count + 1} on every start makes a popular exam's row
 * a hot spot: thousands of starts would queue on one row lock. Instead each start does a Redis HINCRBY
 * (lock-free), and one pod flushes the totals to Postgres every minute.
 * The count is cosmetic, so losing a minute of increments if Redis restarts is acceptable.
 */
@Component
public class AttemptCounter {

    private static final Logger log = LoggerFactory.getLogger(AttemptCounter.class);
    static final String KEY = "prephub:attempt-count-deltas";

    private final StringRedisTemplate redis;
    private final JdbcTemplate jdbc;

    public AttemptCounter(StringRedisTemplate redis, JdbcTemplate jdbc) {
        this.redis = redis;
        this.jdbc = jdbc;
    }

    public void increment(long examId) {
        try {
            redis.opsForHash().increment(KEY, String.valueOf(examId), 1);
        } catch (RuntimeException e) {
            // Never fail a test start because of a cosmetic counter.
            log.warn("Could not count attempt for exam {}: {}", examId, e.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT1M")
    @SchedulerLock(name = "flushAttemptCounts", lockAtMostFor = "PT5M")
    public void flush() {
        if (!Boolean.TRUE.equals(redis.hasKey(KEY))) return;
        // Atomically move the hash aside so new increments go to a fresh key while we write these.
        String batchKey = KEY + ":flushing:" + UUID.randomUUID();
        redis.rename(KEY, batchKey);

        Map<Object, Object> deltas = redis.opsForHash().entries(batchKey);
        List<Object[]> params = new ArrayList<>();
        deltas.forEach((examId, delta) -> params.add(new Object[]{Long.parseLong(delta.toString()), Long.parseLong(examId.toString())}));
        if (!params.isEmpty()) {
            jdbc.batchUpdate("update exams set attempt_count = attempt_count + ? where id = ?", params);
        }
        redis.delete(batchKey);
    }
}
