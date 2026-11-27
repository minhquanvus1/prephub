package dev.prephub.forum;

import dev.prephub.common.ModerationStatus;
import dev.prephub.forum.ContentGuard.Verdict;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "forum_replies")
public class ForumReply {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long threadId;
    private long userId;
    private String body;
    @Enumerated(EnumType.STRING)
    private ModerationStatus status;
    @Enumerated(EnumType.STRING)
    private Verdict autoVerdict;
    private Instant createdAt = Instant.now();

    protected ForumReply() {
    }

    ForumReply(long threadId, long userId, String body, Verdict verdict, ModerationStatus status) {
        this.threadId = threadId;
        this.userId = userId;
        this.body = body.strip();
        this.autoVerdict = verdict;
        this.status = status;
    }

    void moderate(ModerationStatus decision) {
        this.status = decision;
    }

    public Long getId() { return id; }
    public long getThreadId() { return threadId; }
    public long getUserId() { return userId; }
    public String getBody() { return body; }
    public ModerationStatus getStatus() { return status; }
    public Verdict getAutoVerdict() { return autoVerdict; }
    public Instant getCreatedAt() { return createdAt; }
}
