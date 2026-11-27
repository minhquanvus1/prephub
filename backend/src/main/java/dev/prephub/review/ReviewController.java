package dev.prephub.review;

import dev.prephub.common.CurrentUser;
import dev.prephub.ratelimit.RateLimiter;
import dev.prephub.review.ReviewService.ReviewSummary;
import dev.prephub.review.Review.TargetType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Reading reviews is public; writing one needs an account. */
@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

    public record ReviewRequest(@NotNull TargetType targetType, @NotBlank @Size(max = 150) String slug,
                                @Min(1) @Max(5) int rating, @Size(max = 1000) String comment) {
    }

    private final ReviewService service;
    private final RateLimiter limiter;

    public ReviewController(ReviewService service, RateLimiter limiter) {
        this.service = service;
        this.limiter = limiter;
    }

    @GetMapping
    public ReviewSummary list(@RequestParam TargetType targetType, @RequestParam String slug,
                              @RequestParam(defaultValue = "0") int page, @AuthenticationPrincipal Jwt jwt) {
        return service.summary(targetType, slug, jwt == null ? null : CurrentUser.id(jwt), page);
    }

    @PutMapping
    public ReviewSummary upsert(@Valid @RequestBody ReviewRequest req, @AuthenticationPrincipal Jwt jwt) {
        long userId = CurrentUser.id(jwt);
        if (!limiter.tryAcquire("review:" + userId, 10)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Please wait a minute before posting again.");
        }
        service.upsert(req.targetType(), req.slug(), userId, req.rating(), req.comment());
        return service.summary(req.targetType(), req.slug(), userId, 0);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        service.delete(id, CurrentUser.id(jwt), roles != null && roles.contains("ADMIN"));
        return ResponseEntity.noContent().build();
    }
}
