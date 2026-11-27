package dev.prephub.exam;

import dev.prephub.common.PageResponse;
import dev.prephub.exam.ExamDtos.ExamDetail;
import dev.prephub.exam.ExamDtos.ExamSummary;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;

import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/exams")
public class ExamController {

    private final ExamService service;

    public ExamController(ExamService service) {
        this.service = service;
    }

    /** Public, identical for everyone: let browsers and the CDN cache it briefly, then revalidate in the background. */
    private static final CacheControl PUBLIC_SHORT = CacheControl.maxAge(Duration.ofSeconds(60))
            .cachePublic().staleWhileRevalidate(Duration.ofMinutes(5));

    @GetMapping
    public ResponseEntity<PageResponse<ExamSummary>> list(@RequestParam(required = false) ExamType type,
                                          @RequestParam(required = false) Skill skill,
                                          @RequestParam(required = false) String tag,
                                          @RequestParam(required = false) String q,
                                          @RequestParam(defaultValue = "0") int page) {
        return ResponseEntity.ok().cacheControl(PUBLIC_SHORT).body(service.list(type, skill, tag, q, page));
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ExamDetail> detail(@PathVariable String slug) {
        return ResponseEntity.ok().cacheControl(PUBLIC_SHORT).body(service.detail(slug));
    }
}
