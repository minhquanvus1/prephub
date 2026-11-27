package dev.prephub.forum;

import dev.prephub.common.ModerationStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface ForumReplyRepository extends JpaRepository<ForumReply, Long> {

    record ReplyRow(long id, String author, String body, Instant createdAt, ModerationStatus status, long userId) {
    }

    record PendingRow(long id, long threadId, String threadTitle, String category, String author, String body,
                      ContentGuard.Verdict verdict, Instant createdAt) {
    }

    /** Approved replies, plus the viewer's own pending ones. Served by idx_forum_replies_thread. */
    @Query("""
            select new dev.prephub.forum.ForumReplyRepository$ReplyRow(r.id, u.displayName, r.body, r.createdAt, r.status, r.userId)
            from ForumReply r join User u on u.id = r.userId
            where r.threadId = :threadId and (r.status = dev.prephub.common.ModerationStatus.APPROVED or r.userId = :viewer)
            order by r.createdAt""")
    List<ReplyRow> visible(@Param("threadId") long threadId, @Param("viewer") long viewerId);

    @Query("""
            select new dev.prephub.forum.ForumReplyRepository$PendingRow(r.id, t.id, t.title, t.category, u.displayName, r.body, r.autoVerdict, r.createdAt)
            from ForumReply r join ForumThread t on t.id = r.threadId join User u on u.id = r.userId
            where r.status = dev.prephub.common.ModerationStatus.PENDING order by r.createdAt""")
    List<PendingRow> pending(Pageable page);

    long countByUserIdAndStatus(long userId, ModerationStatus status);
}
