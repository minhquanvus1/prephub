package dev.prephub.exam;

import dev.prephub.config.AppProperties;
import dev.prephub.dictation.DictationService;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.forum.ForumService;
import dev.prephub.practice.PracticeService;
import dev.prephub.practice.PracticeSkill;
import dev.prephub.seo.Guides;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/**
 * sitemap.xml for Google: home, Vietnamese guides, every published test, every Writing/Speaking task,
 * dictation exercises and approved forum questions. Submit it once in Google Search Console.
 */
@RestController
public class SitemapController {

    private final ExamRepository exams;
    private final PracticeService practice;
    private final DictationService dictation;
    private final ForumService forum;
    private final AppProperties props;

    public SitemapController(ExamRepository exams, PracticeService practice, DictationService dictation, ForumService forum, AppProperties props) {
        this.exams = exams;
        this.practice = practice;
        this.dictation = dictation;
        this.forum = forum;
        this.props = props;
    }

    @GetMapping(value = "/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> sitemap() {
        String base = props.publicBaseUrl().replaceAll("/+$", "");
        StringBuilder xml = new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8"?>
                <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
                """);
        url(xml, base, "/", null, "daily", "1.0");
        for (Guides.Guide g : Guides.all()) url(xml, base, "/" + g.slug(), null, "weekly", "0.9");
        for (String p : new String[]{"/tests", "/dictation", "/forum", "/shorts", "/games", "/live", "/stories", "/premium"}) {
            url(xml, base, p, null, "daily", "0.8");
        }
        for (var e : exams.findSitemapEntries(ExamStatus.PUBLISHED)) {
            url(xml, base, "/tests/" + e.getSlug(), DateTimeFormatter.ISO_LOCAL_DATE.format(e.getCreatedAt().atOffset(ZoneOffset.UTC)), "monthly", "0.8");
        }
        for (PracticeSkill s : PracticeSkill.values()) {
            practice.list(s).forEach(t -> url(xml, base, "/practice/" + t.slug(), null, "monthly", "0.7"));
        }
        dictation.list().forEach(d -> url(xml, base, "/dictation/" + d.id(), null, "monthly", "0.6"));
        for (int page = 0; page < 25; page++) {
            var threads = forum.list(null, null, page);
            threads.items().forEach(t -> url(xml, base, "/forum/" + t.id(),
                    DateTimeFormatter.ISO_LOCAL_DATE.format(t.lastActivityAt().atOffset(ZoneOffset.UTC)), "weekly", "0.5"));
            if (page + 1 >= threads.totalPages()) break;
        }
        xml.append("</urlset>\n");
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic()).body(xml.toString());
    }

    private static void url(StringBuilder xml, String base, String path, String lastmod, String freq, String priority) {
        xml.append("  <url><loc>").append(base).append(path).append("</loc>");
        if (lastmod != null) xml.append("<lastmod>").append(lastmod).append("</lastmod>");
        xml.append("<changefreq>").append(freq).append("</changefreq><priority>").append(priority).append("</priority></url>\n");
    }
}
