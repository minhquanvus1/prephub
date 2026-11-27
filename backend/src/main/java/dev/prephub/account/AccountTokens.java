package dev.prephub.account;

import dev.prephub.account.AccountToken.Purpose;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

/** Issues and redeems single-use, expiring tokens for email links. The raw token only ever exists in the email. */
@Component
public class AccountTokens {

    private final AccountTokenRepository repo;
    private final SecureRandom random = new SecureRandom();   // thread-safe

    public AccountTokens(AccountTokenRepository repo) {
        this.repo = repo;
    }

    /** Creates a new token; older unused tokens for the same purpose stop working. */
    @Transactional
    public String issue(long userId, Purpose purpose, Duration ttl) {
        repo.invalidateAll(userId, purpose, Instant.now());
        byte[] raw = new byte[32];
        random.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        repo.save(new AccountToken(hash(token), userId, purpose, ttl));
        return token;
    }

    /** Returns the token's user if it was valid, marking it used in the same step. */
    @Transactional
    public Optional<Long> consume(String token, Purpose purpose) {
        if (token == null || token.isBlank() || token.length() > 100) return Optional.empty();
        String h = hash(token);
        if (repo.consume(h, purpose, Instant.now()) == 0) return Optional.empty();
        return repo.findById(h).map(AccountToken::getUserId);
    }

    /** Tokens sent in the last hour, to stop the forms being used to flood someone's inbox. */
    @Transactional(readOnly = true)
    public long sentInLastHour(long userId, Purpose purpose) {
        return repo.countByUserIdAndPurposeAndCreatedAtAfter(userId, purpose, Instant.now().minus(1, ChronoUnit.HOURS));
    }

    @Transactional
    public int purgeExpired() {
        return repo.deleteExpiredBefore(Instant.now().minus(7, ChronoUnit.DAYS));
    }

    static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
