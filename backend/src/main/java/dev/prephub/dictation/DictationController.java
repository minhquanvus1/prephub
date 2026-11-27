package dev.prephub.dictation;

import dev.prephub.dictation.DictationService.DictationDetail;
import dev.prephub.dictation.DictationService.DictationSummary;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/** Dictation and shadowing exercises (see DictationService). Public, cached in Redis and by browsers/CDN. */
@RestController
@RequestMapping("/api/v1/dictations")
public class DictationController {

    private static final CacheControl PUBLIC = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();

    private final DictationService service;

    public DictationController(DictationService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<DictationSummary>> list() {
        return ResponseEntity.ok().cacheControl(PUBLIC).body(service.list());
    }

    @GetMapping("/{sectionId}")
    public ResponseEntity<DictationDetail> detail(@PathVariable long sectionId) {
        return ResponseEntity.ok().cacheControl(PUBLIC).body(service.detail(sectionId));
    }
}
