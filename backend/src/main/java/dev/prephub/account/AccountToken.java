package dev.prephub.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Duration;
import java.time.Instant;

/** A single-use email link token. Only its SHA-256 hash is stored. */
@Entity
@Table(name = "account_tokens")
public class AccountToken {

    public enum Purpose { VERIFY_EMAIL, RESET_PASSWORD }

    @Id
    @Column(name = "token_hash", length = 64)
    private String tokenHash;
    private long userId;
    @Enumerated(EnumType.STRING)
    private Purpose purpose;
    private Instant expiresAt;
    private Instant usedAt;
    private Instant createdAt = Instant.now();

    protected AccountToken() {
    }

    AccountToken(String tokenHash, long userId, Purpose purpose, Duration ttl) {
        this.tokenHash = tokenHash;
        this.userId = userId;
        this.purpose = purpose;
        this.expiresAt = createdAt.plus(ttl);
    }

    public long getUserId() { return userId; }
    public Purpose getPurpose() { return purpose; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getUsedAt() { return usedAt; }
}
