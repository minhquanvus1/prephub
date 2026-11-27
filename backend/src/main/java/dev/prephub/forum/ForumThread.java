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
@Table(name = "forum_threads")
public class ForumThread {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long userId;
    private String category;
    private String title;
    private String body;
    @Enumerated(EnumType.STRING)
    private ModerationStatus status;
    @Enumerated(EnumType.STRING)
    private Verdict autoVerdict;
    private int replyCount;
    private Instant lastActivityAt = Instant.now();
    private Instant createdAt = Instant.now();

    protected ForumThread() {
    }

    ForumThread(long userId, String category, String title, String body, Verdict verdict) {
        this.userId = userId;
        this.category = category;
        this.title = title.strip();
        this.body = body.strip();
        this.autoVerdict = verdict;
        // Obvious spam is rejected at once; everything else waits for a moderator.
        this.status = verdict == Verdict.SPAM ? ModerationStatus.REJECTED : ModerationStatus.PENDING;
    }

    void moderate(ModerationStatus decision) {
        this.status = decision;
        this.lastActivityAt = Instant.now();
    }

    boolean isPublic() {
        return status == ModerationStatus.APPROVED;
    }

    public Long getId() { return id; }
    public long getUserId() { return userId; }
    public String getCategory() { return category; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public ModerationStatus getStatus() { return status; }
    public Verdict getAutoVerdict() { return autoVerdict; }
    public Instant getCreatedAt() { return createdAt; }
}
