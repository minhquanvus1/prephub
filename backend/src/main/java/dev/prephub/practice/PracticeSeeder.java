package dev.prephub.practice;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;

/** Loads classpath:seed/tasks/*.json into practice_tasks, once per slug. Called by DataSeeder. */
@Component
public class PracticeSeeder {

    private static final Logger log = LoggerFactory.getLogger(PracticeSeeder.class);

    private final PracticeTaskRepository tasks;
    private final ObjectMapper objectMapper;

    public PracticeSeeder(PracticeTaskRepository tasks, ObjectMapper objectMapper) {
        this.tasks = tasks;
        this.objectMapper = objectMapper;
    }

    @Transactional
    @org.springframework.cache.annotation.CacheEvict(cacheNames = {dev.prephub.config.CacheConfig.TASK_LIST, dev.prephub.config.CacheConfig.TASK_DETAIL}, allEntries = true)
    public void seed() throws IOException {
        Resource[] files = new PathMatchingResourcePatternResolver().getResources("classpath:seed/tasks/*.json");
        for (Resource file : files) {
            try (InputStream in = file.getInputStream()) {
                JsonNode t = objectMapper.readTree(in);
                String slug = t.path("slug").asText();
                if (slug.isBlank() || tasks.existsBySlug(slug)) continue;
                tasks.save(new PracticeTask(slug,
                        PracticeSkill.valueOf(t.path("skill").asText()),
                        t.path("part").asText(),
                        t.path("title").asText(),
                        t.path("description").asText(null),
                        objectMapper.writeValueAsString(t.path("prompt")),
                        t.path("modelAnswer").asText(null),
                        t.path("minWords").asInt(0),
                        t.path("durationMinutes").asInt(20)));
                log.info("Seeded practice task {}", slug);
            }
        }
    }
}
