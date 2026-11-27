package dev.prephub.tutor;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.auth.User;
import dev.prephub.auth.UserRepository;
import dev.prephub.common.Errors;
import dev.prephub.notify.NotificationService;
import dev.prephub.practice.TaskSubmissionRepository;
import dev.prephub.tutor.TutorReview.Status;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.EnumSet;
import java.util.List;

/**
 * Human tutor reviews, paid with tutor credits.
 * Learner requests (spends 1 credit) → a tutor claims it → grades each criterion → the learner is notified.
 * Every state change is a conditional UPDATE, so concurrent clicks can never double-spend or double-claim.
 */
@Service
public class TutorService {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    public record Criterion(String name, BigDecimal band, String comment) {
    }

    public record ReviewView(long id, long submissionId, String status, BigDecimal band, JsonNode criteria, String comments,
                             String tutorName, Instant createdAt, Instant completedAt) {
    }

    public record QueueItem(long id, long submissionId, String taskTitle, String skill, String part, String prompt, String customPrompt,
                            String answer, int words, String status, Instant createdAt, boolean mine) {
    }

    public record TutorStats(long done, long doneThisMonth, long waiting) {
    }

    public record TutorSummary(String email, String displayName, String role, long reviewsDone, long doneThisMonth) {
    }

    private final TutorReviewRepository reviews;
    private final TaskSubmissionRepository submissions;
    private final UserRepository users;
    private final NotificationService notifications;
    private final ObjectMapper json;

    public TutorService(TutorReviewRepository reviews, TaskSubmissionRepository submissions, UserRepository users,
                        NotificationService notifications, ObjectMapper json) {
        this.reviews = reviews;
        this.submissions = submissions;
        this.users = users;
        this.notifications = notifications;
        this.json = json;
    }

    // ---- learner

    @Transactional
    public ReviewView request(long submissionId, long learnerId) {
        if (!submissions.existsByIdAndUserId(submissionId, learnerId)) throw Errors.notFound("Submission");
        if (reviews.existsBySubmissionId(submissionId)) throw Errors.conflict("A tutor review was already requested for this answer.");
        if (users.spendTutorCredit(learnerId) == 0) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED, "You need a tutor review credit. Get one on the Premium page.");
        }
        // The unique key on submission_id rolls the whole transaction (credit included) back if a parallel request won.
        reviews.saveAndFlush(new TutorReview(submissionId, learnerId));
        return forLearner(submissionId, learnerId);
    }

    @Transactional(readOnly = true)
    public ReviewView forLearner(long submissionId, long learnerId) {
        var row = reviews.findForLearner(submissionId, learnerId).orElseThrow(() -> Errors.notFound("Tutor review"));
        TutorReview r = row.review();
        return new ReviewView(r.getId(), r.getSubmissionId(), r.getStatus().name(), r.getBand(), parse(r.getCriteria()), r.getComments(),
                row.tutorName(), r.getCreatedAt(), r.getCompletedAt());
    }

    // ---- tutor

    @Transactional(readOnly = true)
    public List<QueueItem> queue(long tutorId) {
        return reviews.queue(tutorId, PageRequest.of(0, 50)).stream()
                .map(q -> new QueueItem(q.id(), q.submissionId(), q.taskTitle(), q.skill().name(), q.part(), promptText(q.prompt()),
                        q.customPrompt(), q.answer(), q.words(), q.status().name(), q.createdAt(),
                        q.tutorId() != null && q.tutorId() == tutorId))
                .toList();
    }

    @Transactional
    public void claim(long reviewId, long tutorId) {
        if (reviews.claim(reviewId, tutorId, Instant.now()) == 0) throw Errors.conflict("Another tutor has already taken this one.");
    }

    @Transactional
    public void grade(long reviewId, long tutorId, BigDecimal band, List<Criterion> criteria, String comments) {
        String criteriaJson;
        try {
            criteriaJson = json.writeValueAsString(criteria);
        } catch (JsonProcessingException e) {
            throw Errors.badRequest("Could not read the criteria.");
        }
        if (reviews.complete(reviewId, tutorId, band, criteriaJson, comments.strip(), Instant.now()) == 0) {
            throw Errors.conflict("Claim this review before grading it.");
        }
        TutorReview r = reviews.findById(reviewId).orElseThrow();
        notifications.notify(r.getLearnerId(), "TUTOR", "Your tutor feedback is ready",
                "A tutor gave your answer band " + band.stripTrailingZeros().toPlainString() + ". Open it to see comments on each criterion.",
                "/submissions/" + r.getSubmissionId());
    }

    @Transactional(readOnly = true)
    public TutorStats stats(long tutorId) {
        return new TutorStats(reviews.countByTutorIdAndStatus(tutorId, Status.DONE),
                reviews.countByTutorIdAndStatusAndCompletedAtAfter(tutorId, Status.DONE, monthStart()),
                reviews.countByStatus(Status.REQUESTED));
    }

    // ---- admin

    @Transactional
    public void setRole(String email, User.Role role) {
        users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> Errors.notFound("User")).changeRole(role);
    }

    @Transactional(readOnly = true)
    public List<TutorSummary> tutors() {
        return reviews.tutors(EnumSet.of(User.Role.TUTOR, User.Role.ADMIN), monthStart()).stream()
                .map(t -> new TutorSummary(t.email(), t.displayName(), t.role().name(), t.reviewsDone(), t.doneThisMonth()))
                .toList();
    }

    // ---- helpers

    private static Instant monthStart() {
        return ZonedDateTime.now(VN).withDayOfMonth(1).toLocalDate().atStartOfDay(VN).toInstant();
    }

    private JsonNode parse(String raw) {
        if (raw == null) return null;
        try {
            return json.readTree(raw);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    /** The task prompt is JSON ({text, bullets[], questions[]}); tutors see it as plain text. */
    private String promptText(String raw) {
        JsonNode n = parse(raw);
        if (n == null) return "";
        StringBuilder sb = new StringBuilder(n.path("text").asText());
        n.path("bullets").forEach(b -> sb.append("\n• ").append(b.asText()));
        n.path("questions").forEach(q -> sb.append("\n• ").append(q.asText()));
        return sb.toString();
    }
}
