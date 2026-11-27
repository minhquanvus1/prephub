package dev.prephub.insights;

import dev.prephub.common.CurrentUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Predicted bands, weak spots and personal "what to do next" recommendations for the logged-in learner. */
@RestController
@RequestMapping("/api/v1/me")
public class InsightsController {

    private final InsightsService service;

    public InsightsController(InsightsService service) {
        this.service = service;
    }

    @GetMapping("/insights")
    public InsightsService.InsightsView insights(@AuthenticationPrincipal Jwt jwt) {
        return service.forUser(CurrentUser.id(jwt));
    }
}
