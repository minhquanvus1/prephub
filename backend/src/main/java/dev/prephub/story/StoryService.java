package dev.prephub.story;

import dev.prephub.common.DisplayNames;
import dev.prephub.common.Errors;
import dev.prephub.common.ModerationStatus;
import dev.prephub.config.CacheConfig;
import dev.prephub.notify.NotificationService;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Service
public class StoryService {

    public record StoryView(long id, String name, String examType, BigDecimal score, String quote, Instant createdAt, String status) {
        static StoryView of(StoryRepository.StoryRow r) {
            return new StoryView(r.id(), DisplayNames.shortName(r.displayName()), r.examType(), r.score(), r.quote(), r.createdAt(), r.status().name());
        }
    }

    private static final int LIMIT = 50;

    private final StoryRepository stories;
    private final NotificationService notifications;

    public StoryService(StoryRepository stories, NotificationService notifications) {
        this.stories = stories;
        this.notifications = notifications;
    }

    /** The public wall is the same for everyone: cached until an admin approves or rejects a story. */
    @Cacheable(cacheNames = CacheConfig.STORIES, key = "'published'")
    @Transactional(readOnly = true)
    public List<StoryView> published() {
        return byStatus(ModerationStatus.APPROVED);
    }

    @Transactional(readOnly = true)
    public List<StoryView> byStatus(ModerationStatus status) {
        return stories.findRows(status, PageRequest.of(0, LIMIT)).stream().map(StoryView::of).toList();
    }

    @Transactional
    public void submit(long userId, String examType, BigDecimal score, String quote) {
        if (stories.existsByUserIdAndStatus(userId, ModerationStatus.PENDING)) {
            throw Errors.conflict("Your story is already waiting for review. Thank you!");
        }
        stories.save(new Story(userId, examType, score, quote));
    }

    @Transactional
    @CacheEvict(cacheNames = CacheConfig.STORIES, allEntries = true)
    public void decide(long id, ModerationStatus decision) {
        Story story = stories.findById(id).orElseThrow(() -> Errors.notFound("Story"));
        story.decide(decision);
        boolean ok = decision == ModerationStatus.APPROVED;
        notifications.notify(story.getUserId(), "STORY",
                ok ? "Your success story is published 🎉" : "Your story wasn't published",
                ok ? "Thank you for inspiring other learners." : "Stories need to describe your own real experience with GoIELTS.",
                "/stories");
    }
}
