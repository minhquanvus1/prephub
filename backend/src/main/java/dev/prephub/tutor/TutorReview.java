package dev.prephub.tutor;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

/** A human tutor's review of one Writing/Speaking submission. REQUESTED → IN_PROGRESS (claimed) → DONE. */
@Entity
@Table(name = "tutor_reviews")
public class TutorReview {

    public enum Status { REQUESTED, IN_PROGRESS, DONE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long submissionId;
    private long learnerId;
    private Long tutorId;
    @Enumerated(EnumType.STRING)
    private Status status = Status.REQUESTED;
    private BigDecimal band;
    private String criteria;     // JSON [{name, band, comment}]
    private String comments;
    private Instant createdAt = Instant.now();
    private Instant claimedAt;
    private Instant completedAt;

    protected TutorReview() {
    }

    TutorReview(long submissionId, long learnerId) {
        this.submissionId = submissionId;
        this.learnerId = learnerId;
    }

    public Long getId() { return id; }
    public long getSubmissionId() { return submissionId; }
    public long getLearnerId() { return learnerId; }
    public Long getTutorId() { return tutorId; }
    public Status getStatus() { return status; }
    public BigDecimal getBand() { return band; }
    public String getCriteria() { return criteria; }
    public String getComments() { return comments; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getCompletedAt() { return completedAt; }
}
