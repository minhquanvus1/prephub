package dev.prephub.attempt;

import dev.prephub.attempt.AttemptDtos.AttemptSummary;
import dev.prephub.attempt.AttemptDtos.AttemptView;
import dev.prephub.attempt.AttemptDtos.SaveAnswersRequest;
import dev.prephub.attempt.AttemptDtos.StartAttemptRequest;
import dev.prephub.common.CurrentUser;
import dev.prephub.common.PageResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class AttemptController {

    private final AttemptService service;

    public AttemptController(AttemptService service) {
        this.service = service;
    }

    @PostMapping("/exams/{slug}/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    public AttemptView start(@AuthenticationPrincipal Jwt jwt, @PathVariable String slug,
                             @Valid @RequestBody StartAttemptRequest req) {
        return service.start(CurrentUser.id(jwt), slug, req);
    }

    @GetMapping("/attempts/{id}")
    public AttemptView get(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return service.get(CurrentUser.id(jwt), id);
    }

    @PatchMapping("/attempts/{id}/answers")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveAnswers(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                            @Valid @RequestBody SaveAnswersRequest req) {
        service.saveAnswers(CurrentUser.id(jwt), id, req);
    }

    @PostMapping("/attempts/{id}/submit")
    public AttemptView submit(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return service.submit(CurrentUser.id(jwt), id);
    }

    @GetMapping("/me/attempts")
    public PageResponse<AttemptSummary> history(@AuthenticationPrincipal Jwt jwt,
                                                @RequestParam(required = false) Long examId,
                                                @RequestParam(defaultValue = "0") int page) {
        return service.history(CurrentUser.id(jwt), examId, page);
    }
}
