package dev.prephub.forum;

import dev.prephub.common.DisplayNames;
import dev.prephub.common.Errors;
import dev.prephub.common.ModerationStatus;
import dev.prephub.forum.ContentGuard.Verdict;
import dev.prephub.notify.NotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * A moderated Q&A forum for English and IELTS only.
 * Guardrails: fixed categories, length limits, a posting rate limit (controller), an automatic topic/spam check;
 * obvious spam is rejected at once, everything else waits for an admin. Learners with 3+ approved posts have
 * their on-topic replies published straight away.
 * <p>
 * The topic check may call the AI, which can take seconds — so it runs <em>before</em> the database transaction
 * opens. A slow AI call never holds one of the pool's connections (that is what exhausts a pool at peak time).
 */
@Service
public class ForumService {

    public static final Map<String, String> CATEGORIES = Map.of(
            "listening", "Listening", "reading", "Reading", "writing", "Writing", "speaking", "Speaking",
            "grammar", "Grammar", "vocabulary", "Vocabulary", "study-plans", "Study plans & tips", "exam-day", "Exam day & registration");

    private static final int PAGE = 20;
    private static final int TRUSTED_AFTER = 3;

    public record ThreadRow(long id, String category, String title, String excerpt, String author, int replyCount,
                            Instant lastActivityAt, Instant createdAt, String status) {
    }

    public record ReplyView(long id, String author, String body, Instant createdAt, String status, boolean mine) {
    }

    public record ThreadView(long id, String category, String title, String body, String author, Instant createdAt,
                             String status, boolean mine, List<ReplyView> replies) {
    }

    public record ThreadPage(List<ThreadRow> items, int page, int totalPages) {
    }

    public record Posted(long id, String status, String message) {
    }

    public record QueueItem(String type, long id, long threadId, String threadTitle, String category, String author,
                            String text, String verdict, Instant createdAt) {
    }

    private final ForumThreadRepository threads;
    private final ForumReplyRepository replies;
    private final ContentGuard guard;
    private final NotificationService notifications;
    private final TransactionTemplate tx;

    public ForumService(ForumThreadRepository threads, ForumReplyRepository replies, ContentGuard guard,
                        NotificationService notifications, PlatformTransactionManager txManager) {
        this.threads = threads;
        this.replies = replies;
        this.guard = guard;
        this.notifications = notifications;
        this.tx = new TransactionTemplate(txManager);
    }

    @Transactional(readOnly = true)
    public ThreadPage list(String category, String q, int page) {
        String cat = category == null || category.isBlank() ? null : category;
        String like = q == null || q.isBlank() ? null : "%" + q.toLowerCase().replace("%", "").replace("_", "") + "%";
        int p = Math.max(0, page);
        Page<ForumThreadRepository.ThreadListRow> result = threads.list(cat, like, PageRequest.of(p, PAGE));
        return new ThreadPage(result.map(r -> new ThreadRow(r.id(), r.category(), r.title(), r.excerpt(), DisplayNames.shortName(r.author()),
                r.replyCount(), r.lastActivityAt(), r.createdAt(), r.status().name())).getContent(), p, result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public ThreadView thread(long id, Long viewerId, boolean admin) {
        var found = threads.findWithAuthor(id).orElseThrow(() -> Errors.notFound("Thread"));
        ForumThread t = found.thread();
        boolean mine = viewerId != null && t.getUserId() == viewerId;
        // Only approved threads are public; authors and admins can see pending ones.
        if (!t.isPublic() && !mine && !admin) throw Errors.notFound("Thread");
        long viewer = viewerId == null ? -1 : viewerId;
        List<ReplyView> list = replies.visible(id, viewer).stream()
                .map(r -> new ReplyView(r.id(), DisplayNames.shortName(r.author()), r.body(), r.createdAt(), r.status().name(), r.userId() == viewer))
                .toList();
        return new ThreadView(t.getId(), t.getCategory(), t.getTitle(), t.getBody(), DisplayNames.shortName(found.author()), t.getCreatedAt(),
                t.getStatus().name(), mine, list);
    }

    /** Not transactional on purpose: the (possibly slow) topic check runs first, then a short transaction saves. */
    public Posted newThread(long userId, String category, String title, String body) {
        if (!CATEGORIES.containsKey(category)) throw Errors.badRequest("Choose one of the forum categories.");
        Verdict v = guard.check(title, body);
        ForumThread saved = tx.execute(s -> threads.save(new ForumThread(userId, category, title, body, v)));
        return new Posted(saved.getId(), saved.getStatus().name(), message(saved.getStatus(), v));
    }

    public Posted reply(long threadId, long userId, boolean admin, String body) {
        ForumThread thread = threads.findById(threadId).orElseThrow(() -> Errors.notFound("Thread"));
        if (!thread.isPublic()) throw Errors.badRequest("This thread is not open for replies yet.");
        Verdict v = guard.check(null, body);
        return tx.execute(s -> {
            long approved = threads.countByUserIdAndStatus(userId, ModerationStatus.APPROVED)
                    + replies.countByUserIdAndStatus(userId, ModerationStatus.APPROVED);
            ModerationStatus status = v == Verdict.SPAM ? ModerationStatus.REJECTED
                    : admin || (approved >= TRUSTED_AFTER && v == Verdict.ON_TOPIC) ? ModerationStatus.APPROVED : ModerationStatus.PENDING;
            ForumReply saved = replies.save(new ForumReply(threadId, userId, body, v, status));
            if (status == ModerationStatus.APPROVED) onReplyPublished(thread, userId);
            return new Posted(saved.getId(), status.name(), message(status, v));
        });
    }

    // ---- moderation

    @Transactional(readOnly = true)
    public List<QueueItem> queue() {
        List<QueueItem> out = new ArrayList<>();
        threads.pending(PageRequest.of(0, 100)).forEach(t -> out.add(new QueueItem("THREAD", t.id(), t.id(), t.title(), t.category(),
                t.author(), t.body(), verdict(t.verdict()), t.createdAt())));
        replies.pending(PageRequest.of(0, 100)).forEach(r -> out.add(new QueueItem("REPLY", r.id(), r.threadId(), r.threadTitle(), r.category(),
                r.author(), r.body(), verdict(r.verdict()), r.createdAt())));
        out.sort(Comparator.comparing(QueueItem::createdAt));
        return out.size() > 100 ? out.subList(0, 100) : out;
    }

    @Transactional
    public void moderateThread(long id, ModerationStatus decision) {
        ForumThread t = threads.findById(id).orElseThrow(() -> Errors.notFound("Thread"));
        t.moderate(decision);
        boolean ok = decision == ModerationStatus.APPROVED;
        notifications.notify(t.getUserId(), "FORUM", ok ? "Your question is live on the forum" : "Your forum post wasn't approved",
                ok ? "Other learners and tutors can now reply." : "Posts must be about learning English or IELTS.",
                ok ? "/forum/" + id : "/forum");
    }

    @Transactional
    public void moderateReply(long id, ModerationStatus decision) {
        ForumReply r = replies.findById(id).orElseThrow(() -> Errors.notFound("Reply"));
        r.moderate(decision);
        if (decision == ModerationStatus.APPROVED) {
            replies.flush();
            threads.findById(r.getThreadId()).ifPresent(t -> onReplyPublished(t, r.getUserId()));
        }
    }

    // ---- helpers

    private void onReplyPublished(ForumThread thread, long replierId) {
        replies.flush();
        threads.refreshActivity(thread.getId());
        if (thread.getUserId() != replierId) {
            notifications.notify(thread.getUserId(), "FORUM", "New answer to your question", thread.getTitle(), "/forum/" + thread.getId());
        }
    }

    private static String verdict(Verdict v) {
        return v == null ? null : v.name();
    }

    private static String message(ModerationStatus status, Verdict v) {
        return switch (status) {
            case REJECTED -> "This looks like advertising or spam, so it wasn't posted. The forum is only for learning English and IELTS.";
            case APPROVED -> "Posted!";
            case PENDING -> v == Verdict.LIKELY_OFF_TOPIC
                    ? "Sent for review. Note: the forum is only for English and IELTS topics — off-topic posts are not published."
                    : "Thanks! A moderator will check your post shortly. Only you can see it until then.";
        };
    }
}
