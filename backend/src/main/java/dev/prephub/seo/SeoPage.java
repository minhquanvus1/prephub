package dev.prephub.seo;

import java.util.List;

/** What the server puts into a page's HTML for search engines and link previews. */
public record SeoPage(String title, String description, String path, boolean index, List<String> jsonLd, String bodyHtml) {
}
