package dev.prephub.notify;

import dev.prephub.live.LiveHub;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * In-app notifications: stored (nothing is lost while the learner is offline) and pushed instantly over the
 * learner's open WebSocket. The push happens only after the surrounding transaction commits, so a learner is
 * never told about something that was rolled back. Notifying never breaks the action that triggered it.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    public record NotificationView(long id, String kind, String title, String body, String link, boolean read, Instant createdAt) {
        static NotificationView of(Notification n) {
            return new NotificationView(n.getId(), n.getKind(), n.getTitle(), n.getBody(), n.getLink(), n.getReadAt() != null, n.getCreatedAt());
        }
    }

    public record Inbox(List<NotificationView> items, long unread) {
    }

    private final NotificationRepository repo;
    private final LiveHub hub;

    public NotificationService(NotificationRepository repo, LiveHub hub) {
        this.repo = repo;
        this.hub = hub;
    }

    /** Joins the caller's transaction if there is one. */
    @Transactional
    public void notify(long userId, String kind, String title, String body, String link) {
        try {
            Notification saved = repo.save(new Notification(userId, kind, title, body, link));
            Map<String, Object> push = Map.of("type", "notification", "notification", NotificationView.of(saved));
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        hub.sendToUser(userId, push);
                    }
                });
            } else {
                hub.sendToUser(userId, push);
            }
        } catch (RuntimeException e) {
            log.warn("Could not notify user {} ({})", userId, kind, e);
        }
    }

    @Transactional(readOnly = true)
    public Inbox inbox(long userId) {
        return new Inbox(repo.findTop30ByUserIdOrderByCreatedAtDesc(userId).stream().map(NotificationView::of).toList(),
                repo.countByUserIdAndReadAtIsNull(userId));
    }

    @Transactional
    public void markAllRead(long userId) {
        repo.markAllRead(userId, Instant.now());
    }

    @Transactional
    public int purgeOld() {
        Instant now = Instant.now();
        return repo.purge(now.minus(90, ChronoUnit.DAYS), now.minus(365, ChronoUnit.DAYS));
    }
}
