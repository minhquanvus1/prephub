package dev.prephub.ratelimit;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/** Fixed one-minute window per key. Counts in Redis so limits hold across pods; falls back to memory if Redis is down. */
@Component
public class RateLimiter {

    private final StringRedisTemplate redis;
    private final ConcurrentHashMap<String, AtomicInteger> local = new ConcurrentHashMap<>();
    private volatile long localWindow;

    public RateLimiter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** @return true if the call is allowed */
    public boolean tryAcquire(String caller, int perMinute) {
        long window = System.currentTimeMillis() / 60_000;
        String key = "ratelimit:" + caller + ":" + window;
        try {
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1) redis.expire(key, Duration.ofSeconds(70));
            return count == null || count <= perMinute;
        } catch (RuntimeException redisDown) {
            if (window != localWindow) {
                local.clear();
                localWindow = window;
            }
            return local.computeIfAbsent(caller, k -> new AtomicInteger()).incrementAndGet() <= perMinute;
        }
    }
}
