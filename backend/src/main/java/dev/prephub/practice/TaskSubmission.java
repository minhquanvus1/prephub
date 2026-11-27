package dev.prephub.practice;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "task_submissions")
public class TaskSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_id")
    private PracticeTask task;
    private String answerText;
    private String customPrompt;
    private int wordCount;
    private int secondsSpent;
    private BigDecimal band;
    private boolean aiScored;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private String feedback;
    private Instant createdAt;

    protected TaskSubmission() {
    }

    public TaskSubmission(Long userId, PracticeTask task, String answerText, String customPrompt, int wordCount, int secondsSpent,
                          BigDecimal band, boolean aiScored, String feedback) {
        this.customPrompt = customPrompt;
        this.userId = userId;
        this.task = task;
        this.answerText = answerText;
        this.wordCount = wordCount;
        this.secondsSpent = secondsSpent;
        this.band = band;
        this.aiScored = aiScored;
        this.feedback = feedback;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public PracticeTask getTask() { return task; }
    public String getAnswerText() { return answerText; }
    public String getCustomPrompt() { return customPrompt; }
    public int getWordCount() { return wordCount; }
    public int getSecondsSpent() { return secondsSpent; }
    public BigDecimal getBand() { return band; }
    public boolean isAiScored() { return aiScored; }
    public String getFeedback() { return feedback; }
    public Instant getCreatedAt() { return createdAt; }
}
