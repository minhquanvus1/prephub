package dev.prephub.review;

import dev.prephub.review.Review.TargetType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    /** Read model for the review list: a DTO built in the query, so no entities are tracked. */
    record ReviewRow(long id, String displayName, short rating, String comment, Instant updatedAt, long userId) {
    }

    record RatingCount(short rating, long count) {
    }

    Optional<Review> findByTargetTypeAndTargetIdAndUserId(TargetType type, long targetId, long userId);

    @Query("""
            select new dev.prephub.review.ReviewRepository$RatingCount(r.rating, count(r))
            from Review r where r.targetType = :type and r.targetId = :targetId group by r.rating""")
    List<RatingCount> distribution(@Param("type") TargetType type, @Param("targetId") long targetId);

    /** Reviews with a comment first, newest first. Served by idx_reviews_target. */
    @Query("""
            select new dev.prephub.review.ReviewRepository$ReviewRow(r.id, u.displayName, r.rating, r.comment, r.updatedAt, r.userId)
            from Review r join User u on u.id = r.userId
            where r.targetType = :type and r.targetId = :targetId
            order by case when r.comment is null then 1 else 0 end, r.updatedAt desc""")
    List<ReviewRow> page(@Param("type") TargetType type, @Param("targetId") long targetId, Pageable page);

    @Query("""
            select new dev.prephub.review.ReviewRepository$ReviewRow(r.id, u.displayName, r.rating, r.comment, r.updatedAt, r.userId)
            from Review r join User u on u.id = r.userId
            where r.targetType = :type and r.targetId = :targetId and r.userId = :userId""")
    Optional<ReviewRow> mine(@Param("type") TargetType type, @Param("targetId") long targetId, @Param("userId") long userId);

    @Query("select e.id from Exam e where e.slug = :slug and e.status = dev.prephub.exam.ExamEnums.ExamStatus.PUBLISHED")
    Optional<Long> publishedExamId(@Param("slug") String slug);

    @Query("select t.id from PracticeTask t where t.slug = :slug")
    Optional<Long> taskId(@Param("slug") String slug);

    /** Keeps the denormalised stars on the exam card in step (one statement, no read-modify-write race). */
    @Modifying
    @Query(value = """
            update exams set
              rating_count = (select count(*) from reviews where target_type = 'EXAM' and target_id = :id),
              rating_avg = coalesce((select round(avg(rating)::numeric, 2) from reviews where target_type = 'EXAM' and target_id = :id), 0)
            where id = :id""", nativeQuery = true)
    void refreshExamRating(@Param("id") long examId);
}
