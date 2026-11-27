package dev.prephub.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.common.PageResponse;
import dev.prephub.exam.ExamDtos.ExamContent;
import dev.prephub.exam.ExamDtos.ExamDetail;
import dev.prephub.exam.ExamDtos.ExamSummary;
import org.springframework.boot.autoconfigure.cache.RedisCacheManagerBuilderCustomizer;
import org.springframework.cache.Cache;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import dev.prephub.practice.PracticeDtos.TaskDetail;
import dev.prephub.practice.PracticeDtos.TaskSummary;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.BatchStrategies;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;
import org.springframework.data.redis.serializer.RedisSerializer;

import java.time.Duration;

@Configuration
@EnableCaching
public class CacheConfig implements CachingConfigurer {

    private static final Logger log = LoggerFactory.getLogger(CacheConfig.class);

    /** Passages + questions for one exam (no answers). Read on every attempt start/resume. */
    public static final String EXAM_CONTENT = "examContent";
    /** Public test detail page, by slug. */
    public static final String EXAM_DETAIL = "examDetail";
    /** Library pages, by filter combination. Short TTL so new tests and counts show up quickly. */
    public static final String EXAM_LIST = "examList";
    /** Writing/Speaking task lists and prompts. They only change when tasks are seeded, so a longer TTL is fine. */
    public static final String TASK_LIST = "taskList";
    public static final String TASK_DETAIL = "taskDetail";
    public static final String STORIES = "stories";
    public static final String DICTATION_LIST = "dictationList";
    public static final String DICTATION = "dictation";
    /** Top 10 + player count per game pack; very hot during peaks, so cached briefly and rebuilt at most every few seconds. */
    public static final String LEADERBOARD = "leaderboard";

    /**
     * If Redis is slow or down, a cache read/write failure must not fail the request: log it and fall through
     * to the database (reads) or skip caching (writes).
     */
    @Override
    public CacheErrorHandler errorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException e, Cache cache, Object key) {
                log.warn("Cache read failed ({}:{}), using the database: {}", cache.getName(), key, e.toString());
            }

            @Override
            public void handleCachePutError(RuntimeException e, Cache cache, Object key, Object value) {
                log.warn("Cache write failed ({}:{}): {}", cache.getName(), key, e.toString());
            }

            @Override
            public void handleCacheEvictError(RuntimeException e, Cache cache, Object key) {
                log.warn("Cache evict failed ({}:{}): {}", cache.getName(), key, e.toString());
            }

            @Override
            public void handleCacheClearError(RuntimeException e, Cache cache) {
                log.warn("Cache clear failed ({}): {}", cache.getName(), e.toString());
            }
        };
    }

    /**
     * One typed JSON serializer per cache. (A generic serializer with default typing breaks on Java records,
     * which are final, so values would come back as LinkedHashMap.)
     */
    @Bean
    RedisCacheManagerBuilderCustomizer redisCacheCustomizer(ObjectMapper objectMapper, RedisConnectionFactory connectionFactory) {
        var listType = objectMapper.getTypeFactory().constructParametricType(PageResponse.class, ExamSummary.class);
        var taskListType = objectMapper.getTypeFactory().constructCollectionType(List.class, TaskSummary.class);
        var tf = objectMapper.getTypeFactory();
        var storiesType = tf.constructCollectionType(List.class, dev.prephub.story.StoryService.StoryView.class);
        var dictListType = tf.constructCollectionType(List.class, dev.prephub.dictation.DictationService.DictationSummary.class);
        return builder -> builder
                // SCAN instead of KEYS when clearing a whole cache, so Redis isn't blocked.
                .cacheWriter(RedisCacheWriter.nonLockingRedisCacheWriter(connectionFactory, BatchStrategies.scan(1000)))
                .withCacheConfiguration(EXAM_CONTENT,
                        config(Duration.ofHours(1), new Jackson2JsonRedisSerializer<>(objectMapper, ExamContent.class)))
                .withCacheConfiguration(EXAM_DETAIL,
                        config(Duration.ofMinutes(5), new Jackson2JsonRedisSerializer<>(objectMapper, ExamDetail.class)))
                .withCacheConfiguration(EXAM_LIST,
                        config(Duration.ofSeconds(60), new Jackson2JsonRedisSerializer<Object>(objectMapper, listType)))
                .withCacheConfiguration(TASK_LIST,
                        config(Duration.ofMinutes(10), new Jackson2JsonRedisSerializer<Object>(objectMapper, taskListType)))
                .withCacheConfiguration(TASK_DETAIL,
                        config(Duration.ofMinutes(10), new Jackson2JsonRedisSerializer<>(objectMapper, TaskDetail.class)))
                .withCacheConfiguration(STORIES,
                        config(Duration.ofMinutes(5), new Jackson2JsonRedisSerializer<Object>(objectMapper, storiesType)))
                .withCacheConfiguration(DICTATION_LIST,
                        config(Duration.ofMinutes(10), new Jackson2JsonRedisSerializer<Object>(objectMapper, dictListType)))
                .withCacheConfiguration(DICTATION,
                        config(Duration.ofMinutes(30), new Jackson2JsonRedisSerializer<>(objectMapper, dev.prephub.dictation.DictationService.DictationDetail.class)))
                .withCacheConfiguration(LEADERBOARD,
                        config(Duration.ofSeconds(10), new Jackson2JsonRedisSerializer<>(objectMapper, dev.prephub.game.GameService.TopBoard.class)));
    }

    private static RedisCacheConfiguration config(Duration ttl, RedisSerializer<?> serializer) {
        return RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(ttl)
                .disableCachingNullValues()
                .serializeValuesWith(SerializationPair.fromSerializer(serializer));
    }
}
