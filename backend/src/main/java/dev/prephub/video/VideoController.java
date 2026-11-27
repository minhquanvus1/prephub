package dev.prephub.video;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

@RestController
public class VideoController {

    private final VideoFeedService feed;

    public VideoController(VideoFeedService feed) {
        this.feed = feed;
    }

    /** Public. Same seed + page = same result, so browsers and CDNs may cache it for a few minutes. */
    @GetMapping("/api/v1/videos")
    public ResponseEntity<VideoFeedService.Page> videos(@RequestParam(defaultValue = "1") long seed,
                                                        @RequestParam(defaultValue = "0") int page,
                                                        @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
                .body(feed.page(seed, page, Math.min(30, Math.max(1, size))));
    }
}
