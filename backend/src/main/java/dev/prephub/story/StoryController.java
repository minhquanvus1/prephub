package dev.prephub.story;

import dev.prephub.common.CurrentUser;
import dev.prephub.common.Errors;
import dev.prephub.common.ModerationStatus;
import dev.prephub.story.StoryService.StoryView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

/**
 * Success stories written by real learners. Nothing is shown until an admin approves it, and every story
 * is labelled with the learner's (shortened) name and their self-reported score.
 */
@RestController
public class StoryController {

    public record StoryRequest(@NotNull @Pattern(regexp = "IELTS|TOEIC") String examType,
                               @DecimalMin("0") @DecimalMax("990") BigDecimal score,
                               @NotNull @Size(min = 20, max = 600) String quote,
                               @AssertTrue(message = "Please confirm we may publish your story") boolean consent) {
    }

    private final StoryService stories;

    public StoryController(StoryService stories) {
        this.stories = stories;
    }

    @GetMapping("/api/v1/stories")
    public List<StoryView> published() {
        return stories.published();
    }

    @PostMapping("/api/v1/stories")
    @ResponseStatus(HttpStatus.CREATED)
    public void submit(@Valid @RequestBody StoryRequest req, @AuthenticationPrincipal Jwt jwt) {
        if ("IELTS".equals(req.examType()) && req.score() != null && req.score().compareTo(BigDecimal.valueOf(9)) > 0) {
            throw Errors.badRequest("IELTS bands go up to 9.");
        }
        stories.submit(CurrentUser.id(jwt), req.examType(), req.score(), req.quote());
    }

    @GetMapping("/api/v1/admin/stories")
    public List<StoryView> forReview(@RequestParam(defaultValue = "PENDING") ModerationStatus status) {
        return stories.byStatus(status);
    }

    @PostMapping("/api/v1/admin/stories/{id}/{decision}")
    public void decide(@PathVariable long id, @PathVariable String decision) {
        stories.decide(id, switch (decision) {
            case "approve" -> ModerationStatus.APPROVED;
            case "reject" -> ModerationStatus.REJECTED;
            default -> throw Errors.badRequest("Use approve or reject.");
        });
    }
}
