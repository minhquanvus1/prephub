package dev.prephub.tutor;

import dev.prephub.auth.User;
import dev.prephub.common.CurrentUser;
import dev.prephub.tutor.TutorService.Criterion;
import dev.prephub.tutor.TutorService.QueueItem;
import dev.prephub.tutor.TutorService.ReviewView;
import dev.prephub.tutor.TutorService.TutorStats;
import dev.prephub.tutor.TutorService.TutorSummary;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;

/** HTTP layer only: validation, who may call what, and mapping to {@link TutorService}. */
@RestController
public class TutorController {

    public record CriterionRequest(@NotBlank String name, @DecimalMin("0") @DecimalMax("9") BigDecimal band, @Size(max = 1000) String comment) {
    }

    public record GradeRequest(@NotEmpty List<@Valid CriterionRequest> criteria, @NotNull @DecimalMin("0") @DecimalMax("9") BigDecimal band,
                               @NotBlank @Size(max = 5000) String comments) {
    }

    public record RoleRequest(@NotBlank @Email String email, @NotNull User.Role role) {
    }

    private final TutorService tutors;

    public TutorController(TutorService tutors) {
        this.tutors = tutors;
    }

    // ---- learner

    @PostMapping("/api/v1/submissions/{id}/tutor-review")
    public ReviewView request(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        return tutors.request(id, CurrentUser.id(jwt));
    }

    @GetMapping("/api/v1/submissions/{id}/tutor-review")
    public ReviewView mine(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        return tutors.forLearner(id, CurrentUser.id(jwt));
    }

    // ---- tutor (role TUTOR or ADMIN)

    @GetMapping("/api/v1/tutor/queue")
    public List<QueueItem> queue(@AuthenticationPrincipal Jwt jwt) {
        return tutors.queue(requireTutor(jwt));
    }

    @PostMapping("/api/v1/tutor/reviews/{id}/claim")
    public void claim(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        tutors.claim(id, requireTutor(jwt));
    }

    @PostMapping("/api/v1/tutor/reviews/{id}/grade")
    public void grade(@PathVariable long id, @Valid @RequestBody GradeRequest req, @AuthenticationPrincipal Jwt jwt) {
        tutors.grade(id, requireTutor(jwt), req.band(),
                req.criteria().stream().map(c -> new Criterion(c.name(), c.band(), c.comment())).toList(), req.comments());
    }

    @GetMapping("/api/v1/tutor/stats")
    public TutorStats stats(@AuthenticationPrincipal Jwt jwt) {
        return tutors.stats(requireTutor(jwt));
    }

    // ---- admin (/api/v1/admin/** is ADMIN-only in SecurityConfig)

    @PostMapping("/api/v1/admin/users/role")
    public void setRole(@Valid @RequestBody RoleRequest req) {
        tutors.setRole(req.email(), req.role());
    }

    @GetMapping("/api/v1/admin/tutors")
    public List<TutorSummary> tutorList() {
        return tutors.tutors();
    }

    private static long requireTutor(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        if (roles == null || !(roles.contains("TUTOR") || roles.contains("ADMIN"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tutors only.");
        }
        return CurrentUser.id(jwt);
    }
}
