package dev.prephub.forum;

import dev.prephub.common.ModerationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ForumThreadRepository extends JpaRepository<ForumThread, Long> {

    record ThreadListRow(long id, String category, String title, String excerpt, String author, int replyCount,
                         Instant lastActivityAt, Instant createdAt, ModerationStatus status) {
    }

    record ThreadWithAuthor(ForumThread thread, String author) {
    }

    record PendingRow(long id, String title, String category, String author, String body,
                      ContentGuard.Verdict verdict, Instant createdAt) {
    }

    /** Public list. Served by idx_forum_threads_list (status, category, last_activity_at desc). Only a 180-char excerpt is read. */
    @Query(value = """
            select new dev.prephub.forum.ForumThreadRepository$ThreadListRow(t.id, t.category, t.title, substring(t.body, 1, 180),
                   u.displayName, t.replyCount, t.lastActivityAt, t.createdAt, t.status)
            from ForumThread t join User u on u.id = t.userId
            where t.status = dev.prephub.common.ModerationStatus.APPROVED
              and (:category is null or t.category = :category)
              and (:q is null or lower(t.title) like :q)
            order by t.lastActivityAt desc""",
            countQuery = """
            select count(t) from ForumThread t
            where t.status = dev.prephub.common.ModerationStatus.APPROVED
              and (:category is null or t.category = :category)
              and (:q is null or lower(t.title) like :q)""")
    Page<ThreadListRow> list(@Param("category") String category, @Param("q") String q, Pageable page);

    @Query("""
            select new dev.prephub.forum.ForumThreadRepository$ThreadWithAuthor(t, u.displayName)
            from ForumThread t join User u on u.id = t.userId where t.id = :id""")
    Optional<ThreadWithAuthor> findWithAuthor(@Param("id") long id);

    @Query("""
            select new dev.prephub.forum.ForumThreadRepository$PendingRow(t.id, t.title, t.category, u.displayName, t.body, t.autoVerdict, t.createdAt)
            from ForumThread t join User u on u.id = t.userId
            where t.status = dev.prephub.common.ModerationStatus.PENDING order by t.createdAt""")
    List<PendingRow> pending(Pageable page);

    long countByUserIdAndStatus(long userId, ModerationStatus status);

    /** Recounts approved replies in one statement (no read-modify-write race when replies arrive together). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            update forum_threads set reply_count = (select count(*) from forum_replies where thread_id = :id and status = 'APPROVED'),
                   last_activity_at = now()
            where id = :id""", nativeQuery = true)
    void refreshActivity(@Param("id") long threadId);
}
