package dev.prephub.story;

import dev.prephub.common.ModerationStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public interface StoryRepository extends JpaRepository<Story, Long> {

    record StoryRow(long id, String displayName, String examType, BigDecimal score, String quote, Instant createdAt, ModerationStatus status) {
    }

    /** Served by idx_testimonials_status (status, created_at desc). */
    @Query("""
            select new dev.prephub.story.StoryRepository$StoryRow(s.id, u.displayName, s.examType, s.score, s.quote, s.createdAt, s.status)
            from Story s join User u on u.id = s.userId
            where s.status = :status order by s.createdAt desc""")
    List<StoryRow> findRows(@Param("status") ModerationStatus status, Pageable page);

    boolean existsByUserIdAndStatus(long userId, ModerationStatus status);
}
