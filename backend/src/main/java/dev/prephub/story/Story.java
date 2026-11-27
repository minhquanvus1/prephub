package dev.prephub.story;

import dev.prephub.common.ModerationStatus;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

/** A learner's own success story. Shown publicly only after an admin approves it. */
@Entity
@Table(name = "testimonials")
public class Story {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long userId;
    private String examType;
    private BigDecimal score;
    private String quote;
    @Enumerated(EnumType.STRING)
    private ModerationStatus status = ModerationStatus.PENDING;
    private Instant createdAt = Instant.now();
    private Instant reviewedAt;

    protected Story() {
    }

    Story(long userId, String examType, BigDecimal score, String quote) {
        this.userId = userId;
        this.examType = examType;
        this.score = score;
        this.quote = quote.strip();
    }

    void decide(ModerationStatus decision) {
        this.status = decision;
        this.reviewedAt = Instant.now();
    }

    public Long getId() { return id; }
    public long getUserId() { return userId; }
    public ModerationStatus getStatus() { return status; }
}
