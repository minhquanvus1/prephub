package dev.prephub.tutor;

import dev.prephub.auth.User;
import dev.prephub.tutor.TutorReview.Status;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TutorReviewRepository extends JpaRepository<TutorReview, Long> {

    record ReviewRow(TutorReview review, String tutorName) {
    }

    record QueueRow(long id, long submissionId, String taskTitle, dev.prephub.practice.PracticeSkill skill, String part, String prompt,
                    String customPrompt, String answer, int words, Status status, Instant createdAt, Long tutorId) {
    }

    record TutorRow(String email, String displayName, User.Role role, long reviewsDone, long doneThisMonth) {
    }

    boolean existsBySubmissionId(long submissionId);

    @Query("""
            select new dev.prephub.tutor.TutorReviewRepository$ReviewRow(r, u.displayName)
            from TutorReview r left join User u on u.id = r.tutorId
            where r.submissionId = :submissionId and r.learnerId = :learnerId""")
    Optional<ReviewRow> findForLearner(@Param("submissionId") long submissionId, @Param("learnerId") long learnerId);

    /** Waiting requests plus the ones this tutor has claimed, oldest first. Served by idx_tutor_reviews_status. */
    @Query("""
            select new dev.prephub.tutor.TutorReviewRepository$QueueRow(r.id, s.id, t.title, t.skill, t.part, t.prompt,
                   s.customPrompt, s.answerText, s.wordCount, r.status, r.createdAt, r.tutorId)
            from TutorReview r join TaskSubmission s on s.id = r.submissionId join s.task t
            where r.status = dev.prephub.tutor.TutorReview.Status.REQUESTED
               or (r.status = dev.prephub.tutor.TutorReview.Status.IN_PROGRESS and r.tutorId = :tutorId)
            order by r.createdAt""")
    List<QueueRow> queue(@Param("tutorId") long tutorId, Pageable page);

    /** Atomic claim: succeeds for exactly one tutor even if several click "Claim" at the same moment. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update TutorReview r set r.status = dev.prephub.tutor.TutorReview.Status.IN_PROGRESS, r.tutorId = :tutorId, r.claimedAt = :now
            where r.id = :id and r.status = dev.prephub.tutor.TutorReview.Status.REQUESTED""")
    int claim(@Param("id") long id, @Param("tutorId") long tutorId, @Param("now") Instant now);

    /** Only the tutor who claimed it can finish it, and only once. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update TutorReview r set r.status = dev.prephub.tutor.TutorReview.Status.DONE, r.band = :band, r.criteria = :criteria,
                   r.comments = :comments, r.completedAt = :now
            where r.id = :id and r.tutorId = :tutorId and r.status = dev.prephub.tutor.TutorReview.Status.IN_PROGRESS""")
    int complete(@Param("id") long id, @Param("tutorId") long tutorId, @Param("band") BigDecimal band,
                 @Param("criteria") String criteria, @Param("comments") String comments, @Param("now") Instant now);

    long countByTutorIdAndStatus(Long tutorId, Status status);

    long countByTutorIdAndStatusAndCompletedAtAfter(Long tutorId, Status status, Instant after);

    long countByStatus(Status status);

    @Query("""
            select new dev.prephub.tutor.TutorReviewRepository$TutorRow(u.email, u.displayName, u.role,
                   sum(case when r.status = dev.prephub.tutor.TutorReview.Status.DONE then 1 else 0 end),
                   sum(case when r.status = dev.prephub.tutor.TutorReview.Status.DONE and r.completedAt > :monthStart then 1 else 0 end))
            from User u left join TutorReview r on r.tutorId = u.id
            where u.role in :roles
            group by u.id, u.email, u.displayName, u.role
            order by sum(case when r.status = dev.prephub.tutor.TutorReview.Status.DONE then 1 else 0 end) desc""")
    List<TutorRow> tutors(@Param("roles") Collection<User.Role> roles, @Param("monthStart") Instant monthStart);
}
