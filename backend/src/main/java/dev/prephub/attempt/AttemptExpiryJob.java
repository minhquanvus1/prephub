package dev.prephub.attempt;

import dev.prephub.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Grades attempts whose timer ran out while the learner had the tab closed. */
@Component
public class AttemptExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(AttemptExpiryJob.class);

    private final AttemptRepository attempts;
    private final AttemptService service;
    private final AppProperties props;

    public AttemptExpiryJob(AttemptRepository attempts, AttemptService service, AppProperties props) {
        this.attempts = attempts;
        this.service = service;
        this.props = props;
    }

    private static final int BATCH = 500;

    /** One pod at a time (ShedLock); at most 500 attempts per run so a backlog can't stall the job. */
    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT30S")
    @SchedulerLock(name = "expireOverdueAttempts", lockAtMostFor = "PT5M")
    public void expireOverdueAttempts() {
        Instant cutoff = Instant.now().minusSeconds(props.attempt().graceSeconds());
        for (Long id : attempts.findIdsByStatusAndExpiresAtBefore(Attempt.Status.IN_PROGRESS, cutoff, PageRequest.of(0, BATCH))) {
            try {
                service.expireIfOverdue(id);
            } catch (RuntimeException e) {
                log.warn("Could not expire attempt {}", id, e);
            }
        }
    }
}
