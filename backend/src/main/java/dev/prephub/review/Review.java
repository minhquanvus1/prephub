package dev.prephub.review;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/** One learner's rating (1–5) and optional comment on a test or task. Unique per learner per item. */
@Entity
@Table(name = "reviews")
public class Review {

    public enum TargetType { EXAM, TASK }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    private TargetType targetType;
    private long targetId;
    private long userId;
    private short rating;
    @Column(length = 1000)
    private String comment;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    protected Review() {
    }

    Review(TargetType targetType, long targetId, long userId, int rating, String comment) {
        this.targetType = targetType;
        this.targetId = targetId;
        this.userId = userId;
        edit(rating, comment);
    }

    void edit(int rating, String comment) {
        if (rating < 1 || rating > 5) throw new IllegalArgumentException("rating must be 1-5");
        this.rating = (short) rating;
        this.comment = comment == null || comment.isBlank() ? null : comment.strip();
        this.updatedAt = Instant.now();
    }

    boolean isOwnedBy(long user) {
        return userId == user;
    }

    public Long getId() { return id; }
    public TargetType getTargetType() { return targetType; }
    public long getTargetId() { return targetId; }
    public long getUserId() { return userId; }
    public int getRating() { return rating; }
    public String getComment() { return comment; }
    public Instant getUpdatedAt() { return updatedAt; }
}
