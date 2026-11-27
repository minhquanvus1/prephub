package dev.prephub.seo;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import static dev.prephub.seo.SeoService.esc;

@RestController
public class SeoController {

    private static final String HEAD = "/__seo/head";
    private static final String BODY = "/__seo/body";

    private final SeoService seo;

    public SeoController(SeoService seo) {
        this.seo = seo;
    }

    /** &lt;head&gt; tags for a page. Called by nginx (SSI) while serving index.html: {@code /__seo/head/tests/abc}. */
    @GetMapping(value = {HEAD, HEAD + "/**"}, produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> head(HttpServletRequest req) {
        SeoPage p = seo.page(pathAfter(req, HEAD));
        String url = seo.base() + p.path();
        StringBuilder h = new StringBuilder();
        h.append("<title>").append(esc(p.title())).append("</title>\n")
                .append("<meta name=\"description\" content=\"").append(esc(p.description())).append("\">\n")
                .append("<meta name=\"robots\" content=\"").append(p.index() ? "index,follow,max-image-preview:large" : "noindex,follow").append("\">\n");
        if (p.index()) h.append("<link rel=\"canonical\" href=\"").append(esc(url)).append("\">\n");
        h.append("<meta property=\"og:type\" content=\"website\">\n")
                .append("<meta property=\"og:site_name\" content=\"GoIELTS\">\n")
                .append("<meta property=\"og:locale\" content=\"vi_VN\">\n")
                .append("<meta property=\"og:title\" content=\"").append(esc(p.title())).append("\">\n")
                .append("<meta property=\"og:description\" content=\"").append(esc(p.description())).append("\">\n")
                .append("<meta property=\"og:url\" content=\"").append(esc(url)).append("\">\n")
                .append("<meta property=\"og:image\" content=\"").append(esc(seo.base())).append("/og-image.png\">\n")
                .append("<meta name=\"twitter:card\" content=\"summary_large_image\">\n");
        for (String ld : p.jsonLd()) h.append("<script type=\"application/ld+json\">").append(ld).append("</script>\n");
        return html(h.toString());
    }

    /** The page's main text, placed inside &lt;div id="root"&gt;; React replaces it when the app starts. */
    @GetMapping(value = {BODY, BODY + "/**"}, produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> body(HttpServletRequest req) {
        SeoPage p = seo.page(pathAfter(req, BODY));
        if (p.bodyHtml().isEmpty()) return html("");
        return html("<main class=\"seo-prerender\" style=\"max-width:960px;margin:0 auto;padding:24px;font-family:Inter,system-ui,sans-serif;line-height:1.6\">"
                + "<nav><a href=\"/\">GoIELTS</a> · <a href=\"/tests\">Tests</a> · <a href=\"/luyen-thi-ielts\">Luyện thi IELTS</a> · <a href=\"/forum\">Forum</a></nav>"
                + p.bodyHtml() + "</main>");
    }

    /** robots.txt with the right sitemap address for whichever domain the site runs on. */
    @GetMapping(value = "/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> robots() {
        String body = """
                User-agent: *
                Allow: /
                # Private, per-user pages
                Disallow: /attempts/
                Disallow: /submissions/
                Disallow: /me
                Disallow: /account
                Disallow: /admin
                Disallow: /tutor
                Disallow: /live/
                Disallow: /__seo/
                # Googlebot renders the React pages, so it must be able to read the public API.
                Disallow: /api/v1/me
                Disallow: /api/v1/auth/
                Disallow: /api/v1/admin/
                Disallow: /api/v1/billing/
                Disallow: /api/v1/tutor/
                Disallow: /api/v1/submissions/
                Disallow: /api/v1/ai/

                Sitemap: %s/sitemap.xml
                """.formatted(seo.base());
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic()).body(body);
    }

    // ---- guides (Vietnamese landing pages), used by the React page

    public record GuideView(Guides.Guide guide, List<Map<String, String>> related) {
    }

    @GetMapping("/api/v1/guides/{slug}")
    public ResponseEntity<GuideView> guide(@PathVariable String slug) {
        return Guides.find(slug)
                .map(g -> ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePublic())
                        .body(new GuideView(g, seo.related(g.related()).stream().map(e -> Map.of("href", e.getKey(), "title", e.getValue())).toList())))
                .orElse(ResponseEntity.notFound().build());
    }

    private static String pathAfter(HttpServletRequest req, String prefix) {
        String uri = req.getRequestURI();
        String rest = uri.length() > prefix.length() ? uri.substring(prefix.length()) : "/";
        return rest.isEmpty() ? "/" : rest;
    }

    private static ResponseEntity<String> html(String s) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
                .contentType(new MediaType("text", "html", java.nio.charset.StandardCharsets.UTF_8)).body(s);
    }
}
