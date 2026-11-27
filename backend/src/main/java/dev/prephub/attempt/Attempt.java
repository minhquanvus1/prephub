package dev.prephub.attempt;

import dev.prephub.exam.Exam;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "attempts")
public class Attempt {

    public enum Mode { FULL, PRACTICE }

    public enum Status { IN_PROGRESS, SUBMITTED, EXPIRED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "exam_id")
    private Exam exam;
    @Enumerated(EnumType.STRING)
    private Mode mode;
    @Enumerated(EnumType.STRING)
    private Status status = Status.IN_PROGRESS;
    private Instant startedAt;
    /** Null means untimed practice. */
    private Instant expiresAt;
    private Instant submittedAt;
    private Integer timeSpentSeconds;
    private Integer correctCount;
    private Integer totalCount;
    private BigDecimal scaledScore;

    @ElementCollection
    @CollectionTable(name = "attempt_sections", joinColumns = @JoinColumn(name = "attempt_id"))
    @Column(name = "section_id")
    private Set<Long> sectionIds = new LinkedHashSet<>();

    protected Attempt() {
    }

    public Attempt(long userId, Exam exam, Mode mode, Set<Long> sectionIds, Instant startedAt, Instant expiresAt) {
        this.userId = userId;
        this.exam = exam;
        this.mode = mode;
        this.sectionIds = new LinkedHashSet<>(sectionIds);
        this.startedAt = startedAt;
        this.expiresAt = expiresAt;
    }

    public boolean isOpen() {
        return status == Status.IN_PROGRESS;
    }

    /** True once the deadline plus a grace period (for network latency) has passed. */
    public boolean isPastDeadline(Instant now, int graceSeconds) {
        return expiresAt != null && now.isAfter(expiresAt.plusSeconds(graceSeconds));
    }

    public void finish(Status finalStatus, Instant at, int correct, int total, BigDecimal scaled) {
        Instant end = (expiresAt != null && at.isAfter(expiresAt)) ? expiresAt : at;
        this.status = finalStatus;
        this.submittedAt = end;
        this.timeSpentSeconds = (int) Math.max(0, Duration.between(startedAt, end).getSeconds());
        this.correctCount = correct;
        this.totalCount = total;
        this.scaledScore = scaled;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Exam getExam() { return exam; }
    public Mode getMode() { return mode; }
    public Status getStatus() { return status; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Integer getTimeSpentSeconds() { return timeSpentSeconds; }
    public Integer getCorrectCount() { return correctCount; }
    public Integer getTotalCount() { return totalCount; }
    public BigDecimal getScaledScore() { return scaledScore; }
    public Set<Long> getSectionIds() { return sectionIds; }
}
