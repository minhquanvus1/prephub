package dev.prephub.forum;

import dev.prephub.common.CurrentUser;
import dev.prephub.common.Errors;
import dev.prephub.common.ModerationStatus;
import dev.prephub.forum.ForumService.Posted;
import dev.prephub.forum.ForumService.QueueItem;
import dev.prephub.forum.ForumService.ThreadPage;
import dev.prephub.forum.ForumService.ThreadView;
import dev.prephub.ratelimit.RateLimiter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

/** HTTP layer for the forum: validation, rate limits and roles. Business rules live in {@link ForumService}. */
@RestController
public class ForumController {

    public record NewThread(@NotBlank @Size(min = 3, max = 30) String category, @NotBlank @Size(min = 10, max = 160) String title,
                            @NotBlank @Size(min = 20, max = 5000) String body) {
    }

    public record NewReply(@NotBlank @Size(min = 2, max = 3000) String body) {
    }

    private final ForumService forum;
    private final RateLimiter limiter;

    public ForumController(ForumService forum, RateLimiter limiter) {
        this.forum = forum;
        this.limiter = limiter;
    }

    @GetMapping("/api/v1/forum/categories")
    public Map<String, String> categories() {
        return ForumService.CATEGORIES;
    }

    @GetMapping("/api/v1/forum/threads")
    public ThreadPage threads(@RequestParam(required = false) String category, @RequestParam(defaultValue = "") String q,
                              @RequestParam(defaultValue = "0") int page) {
        return forum.list(category, q, page);
    }

    @GetMapping("/api/v1/forum/threads/{id}")
    public ThreadView thread(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        return forum.thread(id, jwt == null ? null : CurrentUser.id(jwt), isAdmin(jwt));
    }

    @PostMapping("/api/v1/forum/threads")
    public Posted newThread(@Valid @RequestBody NewThread req, @AuthenticationPrincipal Jwt jwt) {
        long userId = CurrentUser.id(jwt);
        throttle(userId);
        return forum.newThread(userId, req.category(), req.title(), req.body());
    }

    @PostMapping("/api/v1/forum/threads/{id}/replies")
    public Posted reply(@PathVariable long id, @Valid @RequestBody NewReply req, @AuthenticationPrincipal Jwt jwt) {
        long userId = CurrentUser.id(jwt);
        throttle(userId);
        return forum.reply(id, userId, isAdmin(jwt), req.body());
    }

    // ---- moderation (admin only: /api/v1/admin/**)

    @GetMapping("/api/v1/admin/forum/queue")
    public List<QueueItem> queue() {
        return forum.queue();
    }

    @PostMapping("/api/v1/admin/forum/{type}/{id}/{decision}")
    public void moderate(@PathVariable String type, @PathVariable long id, @PathVariable String decision) {
        ModerationStatus status = switch (decision) {
            case "approve" -> ModerationStatus.APPROVED;
            case "reject" -> ModerationStatus.REJECTED;
            default -> throw Errors.badRequest("Use approve or reject.");
        };
        switch (type) {
            case "thread" -> forum.moderateThread(id, status);
            case "reply" -> forum.moderateReply(id, status);
            default -> throw Errors.badRequest("Type must be thread or reply.");
        }
    }

    private void throttle(long userId) {
        if (!limiter.tryAcquire("forum:" + userId, 3)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You're posting very quickly. Please wait a minute.");
        }
    }

    private static boolean isAdmin(Jwt jwt) {
        if (jwt == null) return false;
        List<String> roles = jwt.getClaimAsStringList("roles");
        return roles != null && roles.contains("ADMIN");
    }
}
