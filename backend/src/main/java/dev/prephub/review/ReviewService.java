package dev.prephub.review;

import dev.prephub.common.Errors;
import dev.prephub.config.CacheConfig;
import dev.prephub.review.Review.TargetType;
import dev.prephub.review.ReviewRepository.ReviewRow;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

/** Ratings and comments on tests (EXAM) and Writing/Speaking tasks (TASK). One editable review per learner per item. */
@Service
public class ReviewService {

    public record ReviewItem(long id, String author, int rating, String comment, Instant updatedAt, boolean mine) {
        static ReviewItem of(ReviewRow r, Long viewer) {
            return new ReviewItem(r.id(), dev.prephub.common.DisplayNames.shortName(r.displayName()), r.rating(), r.comment(), r.updatedAt(),
                    viewer != null && r.userId() == viewer);
        }
    }

    public record ReviewSummary(double average, int count, int[] distribution, List<ReviewItem> items, ReviewItem mine,
                                int page, int totalPages) {
    }

    private static final int PAGE_SIZE = 10;

    private final ReviewRepository reviews;
    private final TransactionTemplate tx;

    public ReviewService(ReviewRepository reviews, PlatformTransactionManager txManager) {
        this.reviews = reviews;
        this.tx = new TransactionTemplate(txManager);
    }

    private long targetId(TargetType type, String slug) {
        return (type == TargetType.EXAM ? reviews.publishedExamId(slug) : reviews.taskId(slug))
                .orElseThrow(() -> Errors.notFound(type == TargetType.EXAM ? "Test" : "Task"));
    }

    @Transactional(readOnly = true)
    public ReviewSummary summary(TargetType type, String slug, Long viewerId, int page) {
        long id = targetId(type, slug);
        int[] dist = new int[5];
        reviews.distribution(type, id).forEach(rc -> dist[rc.rating() - 1] = (int) rc.count());
        int count = 0;
        long sum = 0;
        for (int i = 0; i < 5; i++) {
            count += dist[i];
            sum += (long) dist[i] * (i + 1);
        }
        int safePage = Math.max(0, page);
        List<ReviewItem> items = reviews.page(type, id, PageRequest.of(safePage, PAGE_SIZE)).stream()
                .map(r -> ReviewItem.of(r, viewerId)).toList();
        ReviewItem mine = viewerId == null ? null : reviews.mine(type, id, viewerId).map(r -> ReviewItem.of(r, viewerId)).orElse(null);
        double avg = count == 0 ? 0 : Math.round(sum * 10.0 / count) / 10.0;
        return new ReviewSummary(avg, count, dist, items, mine, safePage, (count + PAGE_SIZE - 1) / PAGE_SIZE);
    }

    @CacheEvict(cacheNames = {CacheConfig.EXAM_LIST, CacheConfig.EXAM_DETAIL}, allEntries = true)
    public void upsert(TargetType type, String slug, long userId, int rating, String comment) {
        if (rating < 1 || rating > 5) throw Errors.badRequest("Rating must be 1 to 5 stars.");
        try {
            tx.executeWithoutResult(s -> write(type, slug, userId, rating, comment));
        } catch (DataIntegrityViolationException raced) {
            // A double-click inserted the same review in parallel; the unique key kept one row. Update that one.
            tx.executeWithoutResult(s -> write(type, slug, userId, rating, comment));
        }
    }

    private void write(TargetType type, String slug, long userId, int rating, String comment) {
        long id = targetId(type, slug);
        reviews.findByTargetTypeAndTargetIdAndUserId(type, id, userId).ifPresentOrElse(
                r -> r.edit(rating, comment),
                () -> reviews.save(new Review(type, id, userId, rating, comment)));
        reviews.flush();   // the native rating refresh below must see this row
        if (type == TargetType.EXAM) reviews.refreshExamRating(id);
    }

    @Transactional
    @CacheEvict(cacheNames = {CacheConfig.EXAM_LIST, CacheConfig.EXAM_DETAIL}, allEntries = true)
    public void delete(long reviewId, long userId, boolean admin) {
        Review r = reviews.findById(reviewId).orElseThrow(() -> Errors.notFound("Review"));
        if (!admin && !r.isOwnedBy(userId)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own review.");
        reviews.delete(r);
        reviews.flush();
        if (r.getTargetType() == TargetType.EXAM) reviews.refreshExamRating(r.getTargetId());
    }

}
