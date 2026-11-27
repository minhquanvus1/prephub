package dev.prephub.practice;

import dev.prephub.common.CurrentUser;
import dev.prephub.common.PageResponse;
import dev.prephub.practice.PracticeDtos.SubmissionSummary;
import dev.prephub.practice.PracticeDtos.SubmissionView;
import dev.prephub.practice.PracticeDtos.SubmitRequest;
import dev.prephub.practice.PracticeDtos.TaskDetail;
import dev.prephub.practice.PracticeDtos.TaskSummary;
import dev.prephub.ratelimit.RateLimiter;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Writing and Speaking practice. Browsing is public; submitting needs an account. */
@RestController
@RequestMapping("/api/v1")
public class PracticeController {

    private static final CacheControl PUBLIC_SHORT = CacheControl.maxAge(Duration.ofSeconds(60)).cachePublic();
    /** Scoring can call the AI, so submissions are limited per learner. */
    private static final int SUBMISSIONS_PER_MINUTE = 4;

    private final PracticeService service;
    private final RateLimiter limiter;

    public PracticeController(PracticeService service, RateLimiter limiter) {
        this.service = service;
        this.limiter = limiter;
    }

    @GetMapping("/tasks")
    public ResponseEntity<List<TaskSummary>> list(@RequestParam(required = false) PracticeSkill skill) {
        return ResponseEntity.ok().cacheControl(PUBLIC_SHORT).body(service.list(skill));
    }

    @GetMapping("/tasks/{slug}")
    public ResponseEntity<TaskDetail> detail(@PathVariable String slug) {
        return ResponseEntity.ok().cacheControl(PUBLIC_SHORT).body(service.detail(slug));
    }

    @PostMapping("/tasks/{slug}/submissions")
    public SubmissionView submit(@PathVariable String slug, @Valid @RequestBody SubmitRequest req, @AuthenticationPrincipal Jwt jwt) {
        long userId = CurrentUser.id(jwt);
        if (!limiter.tryAcquire("submit:" + userId, SUBMISSIONS_PER_MINUTE)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You've submitted several answers in a row. Please wait a minute.");
        }
        return service.submit(userId, slug, req);
    }

    @GetMapping("/submissions/{id}")
    public SubmissionView get(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        return service.get(CurrentUser.id(jwt), id);
    }

    public record QuotaView(boolean aiEnabled, int used, int limit, int remaining) {
    }

    @GetMapping("/me/ai-quota")
    public QuotaView quota(@AuthenticationPrincipal Jwt jwt) {
        AiQuota.Status s = service.quota(CurrentUser.id(jwt));
        return new QuotaView(service.aiAvailable(), s.used(), s.limit(), s.remaining());
    }

    @GetMapping("/me/submissions")
    public PageResponse<SubmissionSummary> mine(@RequestParam(defaultValue = "0") int page, @AuthenticationPrincipal Jwt jwt) {
        return service.mine(CurrentUser.id(jwt), page);
    }
}
