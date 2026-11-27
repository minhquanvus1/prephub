package dev.prephub.jobs;

import dev.prephub.account.AccountTokens;
import dev.prephub.billing.BillingService;
import dev.prephub.notify.NotificationService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Background jobs. Each runs on one instance at a time (ShedLock), is idempotent (safe to run twice), and only
 * schedules: the work itself lives in the owning service. Times are Vietnam time.
 */
@Component
public class MaintenanceJobs {

    private static final Logger log = LoggerFactory.getLogger(MaintenanceJobs.class);
    private static final String VN = "Asia/Ho_Chi_Minh";

    private final BillingService billing;
    private final AccountTokens tokens;
    private final NotificationService notifications;
    private final EngagementQueries engagement;

    public MaintenanceJobs(BillingService billing, AccountTokens tokens, NotificationService notifications, EngagementQueries engagement) {
        this.billing = billing;
        this.tokens = tokens;
        this.notifications = notifications;
        this.engagement = engagement;
    }

    /** Bank-transfer orders nobody paid within 24 hours. */
    @Scheduled(fixedDelayString = "PT15M", initialDelayString = "PT2M")
    @SchedulerLock(name = "expireUnpaidOrders", lockAtMostFor = "PT10M")
    public void expireUnpaidOrders() {
        int n = billing.expireUnpaidOrders();
        if (n > 0) log.info("Expired {} unpaid orders", n);
    }

    /** Deletes spent email tokens and old notifications so those tables stay small. */
    @Scheduled(cron = "0 15 3 * * *", zone = VN)
    @SchedulerLock(name = "cleanup", lockAtMostFor = "PT30M")
    public void cleanup() {
        log.info("Cleanup: {} tokens, {} notifications removed", tokens.purgeExpired(), notifications.purgeOld());
    }

    /** Three days before Premium runs out. The one-day window means each learner is told once. */
    @Scheduled(cron = "0 5 9 * * *", zone = VN)
    @SchedulerLock(name = "premiumExpiryReminder", lockAtMostFor = "PT30M")
    public void premiumExpiryReminder() {
        Instant now = Instant.now();
        engagement.premiumEndingBetween(now.plus(2, ChronoUnit.DAYS), now.plus(3, ChronoUnit.DAYS)).forEach(id ->
                notifications.notify(id, "PREMIUM", "Your Premium ends in 3 days",
                        "Renew to keep unlimited AI scoring and full test explanations.", "/premium"));
    }

    /** Evening nudge for learners who practised yesterday but not yet today. */
    @Scheduled(cron = "0 0 19 * * *", zone = VN)
    @SchedulerLock(name = "streakReminder", lockAtMostFor = "PT30M")
    public void streakReminder() {
        engagement.streakAtRisk().forEach(id -> notifications.notify(id, "STREAK", "Keep your streak going 🔥",
                "A 10-minute dictation or one Speaking question is enough for today.", "/dictation"));
    }

    /** Monday morning summary of the past week, for learners who practised. */
    @Scheduled(cron = "0 10 8 * * MON", zone = VN)
    @SchedulerLock(name = "weeklySummary", lockAtMostFor = "PT1H")
    public void weeklySummary() {
        engagement.lastWeek().forEach(r -> {
            StringBuilder body = new StringBuilder("Last week: ").append(r.getTests()).append(r.getTests() == 1 ? " test" : " tests")
                    .append(", ").append(r.getAnswers()).append(r.getAnswers() == 1 ? " Writing/Speaking answer" : " Writing/Speaking answers");
            if (r.getBest() != null) body.append(", best score ").append(r.getBest().stripTrailingZeros().toPlainString());
            notifications.notify(r.getUserId(), "WEEKLY", "Your week on GoIELTS", body.append(". See what to practise next.").toString(), "/me");
        });
    }
}
