package dev.prephub.notify;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /** Served by idx_notifications_user (user_id, created_at desc). */
    List<Notification> findTop30ByUserIdOrderByCreatedAtDesc(long userId);

    /** Served by the partial index idx_notifications_unread. */
    long countByUserIdAndReadAtIsNull(long userId);

    @Modifying
    @Query("update Notification n set n.readAt = :now where n.userId = :userId and n.readAt is null")
    int markAllRead(@Param("userId") long userId, @Param("now") Instant now);

    @Modifying
    @Query("delete from Notification n where (n.readAt is not null and n.readAt < :readBefore) or n.createdAt < :createdBefore")
    int purge(@Param("readBefore") Instant readBefore, @Param("createdBefore") Instant createdBefore);
}
