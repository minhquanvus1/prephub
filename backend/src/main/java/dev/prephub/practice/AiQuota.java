package dev.prephub.practice;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneOffset;

/**
 * Free daily allowance of AI-scored answers per learner (AI costs money per call). Past it, answers are still
 * scored — with the rule-based check — and the allowance resets at midnight (Vietnam time).
 */
@Component
public class AiQuota {

    public record Status(int used, int limit) {
        public int remaining() {
            return Math.max(0, limit - used);
        }
    }

    private final StringRedisTemplate redis;
    private final int dailyLimit;
    private final int premiumLimit;
    private final dev.prephub.billing.BillingService billing;

    public AiQuota(StringRedisTemplate redis, dev.prephub.billing.BillingService billing,
                   @Value("${app.ai.daily-scoring-per-user:5}") int dailyLimit,
                   @Value("${app.ai.daily-scoring-premium:100}") int premiumLimit) {
        this.redis = redis;
        this.billing = billing;
        this.dailyLimit = dailyLimit;
        this.premiumLimit = premiumLimit;
    }

    /** Premium learners get a much larger daily allowance. */
    private int limitFor(long userId) {
        try {
            return billing.isPremium(userId) ? premiumLimit : dailyLimit;
        } catch (RuntimeException e) {
            return dailyLimit;
        }
    }

    private static String key(long userId) {
        return "aiquota:" + userId + ":" + LocalDate.now(ZoneOffset.ofHours(7));
    }

    public Status status(long userId) {
        try {
            String v = redis.opsForValue().get(key(userId));
            return new Status(v == null ? 0 : Integer.parseInt(v), limitFor(userId));
        } catch (RuntimeException e) {
            return new Status(0, limitFor(userId));
        }
    }

    /** Takes one unit if any are left. If Redis is down we allow it (better than blocking learners). */
    public boolean tryUse(long userId) {
        try {
            Long n = redis.opsForValue().increment(key(userId));
            if (n != null && n == 1) redis.expire(key(userId), Duration.ofHours(26));
            if (n != null && n > limitFor(userId)) {
                redis.opsForValue().decrement(key(userId));
                return false;
            }
            return true;
        } catch (RuntimeException e) {
            return true;
        }
    }

    /** Gives a unit back when the AI call didn't happen or failed. */
    public void refund(long userId) {
        try {
            redis.opsForValue().decrement(key(userId));
        } catch (RuntimeException ignored) {
            // best effort
        }
    }
}
