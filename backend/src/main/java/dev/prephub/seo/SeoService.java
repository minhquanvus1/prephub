package dev.prephub.seo;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.config.AppProperties;
import dev.prephub.dictation.DictationService;
import dev.prephub.exam.ExamContentService;
import dev.prephub.exam.ExamDtos.ExamSummary;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import dev.prephub.exam.ExamService;
import dev.prephub.forum.ForumService;
import dev.prephub.practice.PracticeDtos.TaskSummary;
import dev.prephub.practice.PracticeService;
import dev.prephub.practice.PracticeSkill;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Builds the server-side version of each public page: title, description, canonical URL, social preview tags,
 * schema.org structured data, and the page's main text. nginx inserts it into index.html (SSI), so Google and
 * Facebook/Zalo previews see real content immediately; React then takes over the page as usual.
 * Everything shown here is also visible in the app (no hidden "SEO-only" text).
 */
@Service
public class SeoService {

    private static final Logger log = LoggerFactory.getLogger(SeoService.class);
    private static final long TTL_MS = 10 * 60_000;
    private static final int MAX_CACHED = 5000;
    private static final Set<String> PRIVATE = Set.of("/me", "/admin", "/account", "/login", "/register", "/tutor", "/forgot-password",
            "/reset-password", "/verify-email", "/auth/social");
    private static final Pattern TAGS = Pattern.compile("<[^>]+>");
    private static final Pattern SAFE_HTML = Pattern.compile("(?i)<(script|style|iframe|object|embed)[^>]*>.*?</\\1>|on\\w+\\s*=\\s*\"[^\"]*\"", Pattern.DOTALL);

    private record Cached(SeoPage page, long at) {
    }

    private final ExamService exams;
    private final ExamContentService examContent;
    private final PracticeService practice;
    private final ForumService forum;
    private final DictationService dictation;
    private final ObjectMapper json;
    private final String base;
    private final Map<String, Cached> cache = new ConcurrentHashMap<>();

    public SeoService(ExamService exams, ExamContentService examContent, PracticeService practice, ForumService forum,
                      DictationService dictation, ObjectMapper json, AppProperties props) {
        this.exams = exams;
        this.examContent = examContent;
        this.practice = practice;
        this.forum = forum;
        this.dictation = dictation;
        this.json = json;
        this.base = props.publicBaseUrl().replaceAll("/+$", "");
    }

    public String base() {
        return base;
    }

    public SeoPage page(String rawPath) {
        String path = normalise(rawPath);
        Cached c = cache.get(path);
        long now = System.currentTimeMillis();
        if (c != null && now - c.at() < TTL_MS) return c.page();
        SeoPage p;
        try {
            p = build(path);
        } catch (RuntimeException e) {   // unknown slug, deleted thread…
            log.debug("SEO page {} not found: {}", path, e.toString());
            p = new SeoPage("Page not found | GoIELTS", "This page does not exist.", path, false, List.of(), "");
        }
        if (cache.size() > MAX_CACHED) cache.clear();
        cache.put(path, new Cached(p, now));
        return p;
    }

    // ---------------------------------------------------------------- routing

    private SeoPage build(String path) {
        if (PRIVATE.contains(path) || path.startsWith("/attempts/") || path.startsWith("/submissions/") || path.startsWith("/live/")
                || path.matches("/practice/.+/do")) {
            return new SeoPage("GoIELTS", "Free IELTS and TOEIC practice online.", path, false, List.of(), "");
        }
        String[] p = path.substring(1).split("/");
        return switch (p[0]) {
            case "" -> home();
            case "tests" -> p.length == 1 ? testList() : test(p[1]);
            case "practice" -> p.length == 1 ? testList() : task(p[1]);
            case "forum" -> p.length == 1 ? forumList() : thread(Long.parseLong(p[1]));
            case "dictation" -> p.length == 1 ? dictationList() : dictationOne(Long.parseLong(p[1]));
            case "shorts" -> simple(path, "Shorts — English and IELTS in 60 seconds",
                    "Scroll short videos and 30-second lessons: vocabulary, common mistakes, grammar and IELTS tips.");
            case "games" -> simple(path, "Vocabulary & grammar games B1–C2",
                    "Kahoot-style quizzes for B1, B2, C1 and C2 vocabulary and grammar. Race the clock and climb the leaderboard.");
            case "live" -> simple(path, "Live classroom quiz games for English",
                    "Teachers host a live English quiz with a PIN; students join on their phones. Free.");
            case "stories" -> simple(path, "Learner success stories", "How learners improved their IELTS and TOEIC scores with GoIELTS.");
            case "premium" -> simple(path, "Premium & tutor reviews", "Unlimited AI scoring for Writing and Speaking, and reviews by real IELTS teachers.");
            case "privacy" -> simple(path, "Privacy policy", "How GoIELTS collects, uses and protects your data.");
            case "terms" -> simple(path, "Terms of service", "The rules for using GoIELTS.");
            default -> Guides.find(p[0]).map(this::guide).orElseThrow(() -> new IllegalArgumentException("unknown"));
        };
    }

    // ---------------------------------------------------------------- pages

    private SeoPage home() {
        StringBuilder b = new StringBuilder();
        b.append("<h1>Luyện thi IELTS online miễn phí — Free IELTS &amp; TOEIC practice tests</h1>")
                .append("<p>Timed IELTS Reading and Listening tests with instant band scores and explanations, ")
                .append("Writing and Speaking practice with AI feedback, dictation, vocabulary games and a moderated forum.</p>");
        b.append("<h2>Practice tests</h2><ul>");
        for (ExamSummary e : allExams(null, null, 20)) b.append(li("/tests/" + e.slug(), e.title()));
        b.append("</ul><h2>Hướng dẫn luyện thi</h2><ul>");
        for (Guides.Guide g : Guides.all()) b.append(li("/" + g.slug(), g.h1()));
        b.append("</ul>");
        List<String> ld = List.of(
                ld(Map.of("@context", "https://schema.org", "@type", "Organization", "name", "GoIELTS", "url", base + "/",
                        "logo", base + "/favicon.svg")),
                ld(Map.of("@context", "https://schema.org", "@type", "WebSite", "name", "GoIELTS", "url", base + "/",
                        "inLanguage", List.of("en", "vi"),
                        "potentialAction", Map.of("@type", "SearchAction", "target", base + "/tests?q={search_term_string}",
                                "query-input", "required name=search_term_string"))));
        return new SeoPage("GoIELTS — Luyện thi IELTS online miễn phí | Free IELTS & TOEIC practice tests",
                "Luyện thi IELTS online miễn phí: đề Reading, Listening có đáp án, chấm Writing & Speaking bằng AI. Free timed IELTS and TOEIC practice tests with instant band scores.",
                "/", true, ld, b.toString());
    }

    private SeoPage testList() {
        StringBuilder b = new StringBuilder("<h1>IELTS &amp; TOEIC practice tests</h1><p>Every test is timed and scored instantly, with an explanation for each answer.</p>");
        appendExamList(b, "IELTS Reading", allExams(ExamType.IELTS, Skill.READING, 100));
        appendExamList(b, "IELTS Listening", allExams(ExamType.IELTS, Skill.LISTENING, 100));
        appendExamList(b, "TOEIC", allExams(ExamType.TOEIC, null, 100));
        b.append("<h2>IELTS Writing &amp; Speaking</h2><ul>");
        for (TaskSummary t : allTasks(null)) b.append(li("/practice/" + t.slug(), t.title()));
        b.append("</ul>");
        return new SeoPage("IELTS & TOEIC practice tests online — Reading, Listening, Writing, Speaking",
                "Free IELTS Reading and Listening tests with answers and explanations, Writing Task 1 & 2 and Speaking Part 1–3 practice, plus TOEIC Part 5.",
                "/tests", true, List.of(breadcrumbs(List.of(Map.entry("Tests", "/tests")))), b.toString());
    }

    private SeoPage test(String slug) {
        var d = exams.detail(slug);
        ExamSummary e = d.exam();
        String skill = e.skill() == Skill.READING ? "Reading" : "Listening";
        StringBuilder b = new StringBuilder();
        b.append("<h1>").append(esc(e.title())).append("</h1>");
        if (d.description() != null) b.append("<p>").append(esc(d.description())).append("</p>");
        b.append("<p>").append(e.examType()).append(' ').append(skill).append(" · ").append(e.questionCount()).append(" questions · ")
                .append(e.durationMinutes()).append(" minutes · answers and explanations after you submit.</p>");
        var content = examContent.load(e.id());
        for (var s : content.sections()) {
            b.append("<section><h2>").append(esc(s.title())).append("</h2>");
            if (s.instructions() != null) b.append("<p>").append(esc(s.instructions())).append("</p>");
            if (s.passageHtml() != null) b.append("<div>").append(safe(s.passageHtml())).append("</div>");
            for (var g : s.groups()) {
                if (g.instructions() != null) b.append("<h3>").append(esc(g.instructions())).append("</h3>");
                b.append("<ol>");
                for (var q : g.questions()) b.append("<li value=\"").append(q.number()).append("\">").append(text(q.promptHtml())).append("</li>");
                b.append("</ol>");
            }
            b.append("</section>");
        }
        String desc = d.description() != null ? d.description() : e.title() + ": free timed " + skill + " practice test with instant score.";
        Map<String, Object> quiz = new LinkedHashMap<>();
        quiz.put("@context", "https://schema.org");
        quiz.put("@type", "Quiz");
        quiz.put("name", e.title());
        quiz.put("description", desc);
        quiz.put("url", base + "/tests/" + e.slug());
        quiz.put("inLanguage", "en");
        quiz.put("educationalLevel", e.examType() == ExamType.IELTS ? "IELTS" : "TOEIC");
        quiz.put("about", Map.of("@type", "Thing", "name", e.examType() + " " + skill));
        quiz.put("timeRequired", "PT" + e.durationMinutes() + "M");
        quiz.put("isAccessibleForFree", true);
        quiz.put("provider", Map.of("@type", "Organization", "name", "GoIELTS", "url", base + "/"));
        return new SeoPage(e.title() + " — " + e.examType() + " " + skill + " test online with answers", clip(desc, 158),
                "/tests/" + e.slug(), true,
                List.of(ld(quiz), breadcrumbs(List.of(Map.entry("Tests", "/tests"), Map.entry(e.title(), "/tests/" + e.slug())))),
                b.toString());
    }

    private SeoPage task(String slug) {
        var d = practice.detail(slug);
        TaskSummary t = d.task();
        JsonNode pr = d.prompt();
        StringBuilder b = new StringBuilder("<h1>").append(esc(t.title())).append("</h1>");
        if (t.description() != null) b.append("<p>").append(esc(t.description())).append("</p>");
        String promptText = pr.path("text").asText("");
        if (!promptText.isBlank()) b.append("<blockquote>").append(esc(promptText).replace("\n", "<br>")).append("</blockquote>");
        if (pr.has("bullets")) {
            b.append("<p>You should say:</p><ul>");
            pr.path("bullets").forEach(x -> b.append("<li>").append(esc(x.asText())).append("</li>"));
            b.append("</ul>");
            if (pr.has("finale")) b.append("<p>").append(esc(pr.path("finale").asText())).append("</p>");
        }
        if (pr.has("questions")) {
            b.append("<ol>");
            pr.path("questions").forEach(x -> b.append("<li>").append(esc(x.asText())).append("</li>"));
            b.append("</ol>");
        }
        String kind = t.skill() == PracticeSkill.WRITING ? "IELTS Writing " + t.part() : "IELTS Speaking " + t.part();
        b.append("<p>").append(kind).append(" · ").append(t.durationMinutes()).append(" minutes")
                .append(t.minWords() > 0 && t.skill() == PracticeSkill.WRITING ? " · at least " + t.minWords() + " words" : "")
                .append(" · instant feedback on the four IELTS criteria.</p>");
        String desc = clip((t.description() != null ? t.description() + " " : "") + promptText, 158);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("@context", "https://schema.org");
        res.put("@type", "LearningResource");
        res.put("name", t.title());
        res.put("description", desc);
        res.put("url", base + "/practice/" + t.slug());
        res.put("learningResourceType", "Practice exercise");
        res.put("educationalLevel", "IELTS");
        res.put("teaches", kind);
        res.put("timeRequired", "PT" + t.durationMinutes() + "M");
        res.put("isAccessibleForFree", true);
        return new SeoPage(t.title() + " — " + kind + " practice", desc, "/practice/" + t.slug(), true,
                List.of(ld(res), breadcrumbs(List.of(Map.entry("Tests", "/tests"), Map.entry(t.title(), "/practice/" + t.slug())))),
                b.toString());
    }

    private SeoPage forumList() {
        var page = forum.list(null, null, 0);
        StringBuilder b = new StringBuilder("<h1>IELTS &amp; English Q&amp;A forum</h1><p>Ask questions about IELTS and learning English. Every post is checked by a moderator.</p><ul>");
        page.items().forEach(t -> b.append(li("/forum/" + t.id(), t.title())));
        b.append("</ul>");
        return new SeoPage("IELTS & English learning forum — questions and answers",
                "Ask and answer questions about IELTS Reading, Listening, Writing, Speaking, grammar and vocabulary. Moderated, English-learning topics only.",
                "/forum", true, List.of(), b.toString());
    }

    private SeoPage thread(long id) {
        var t = forum.thread(id, null, false);
        StringBuilder b = new StringBuilder("<h1>").append(esc(t.title())).append("</h1><p>").append(esc(t.body()).replace("\n", "<br>")).append("</p>");
        List<Map<String, Object>> answers = new ArrayList<>();
        if (!t.replies().isEmpty()) b.append("<h2>").append(t.replies().size()).append(t.replies().size() == 1 ? " answer" : " answers").append("</h2>");
        for (var r : t.replies()) {
            b.append("<article><p>").append(esc(r.body()).replace("\n", "<br>")).append("</p><p>— ").append(esc(r.author())).append("</p></article>");
            answers.add(Map.of("@type", "Answer", "text", r.body(), "dateCreated", r.createdAt().toString(),
                    "author", Map.of("@type", "Person", "name", r.author()), "url", base + "/forum/" + id + "#reply-" + r.id()));
        }
        Map<String, Object> q = new LinkedHashMap<>();
        q.put("@type", "Question");
        q.put("name", t.title());
        q.put("text", t.body());
        q.put("answerCount", answers.size());
        q.put("dateCreated", t.createdAt().toString());
        q.put("author", Map.of("@type", "Person", "name", t.author()));
        if (!answers.isEmpty()) q.put("suggestedAnswer", answers);
        return new SeoPage(t.title() + " — IELTS forum", clip(t.body(), 158), "/forum/" + id, true,
                List.of(ld(Map.of("@context", "https://schema.org", "@type", "QAPage", "mainEntity", q)),
                        breadcrumbs(List.of(Map.entry("Forum", "/forum"), Map.entry(t.title(), "/forum/" + id)))),
                b.toString());
    }

    private SeoPage dictationList() {
        StringBuilder b = new StringBuilder("<h1>English dictation practice — luyện nghe chép chính tả</h1><p>Listen to one sentence at a time, type what you hear and see every word you missed.</p><ul>");
        dictation.list().forEach(x -> b.append(li("/dictation/" + x.id(), x.title() + " (" + x.sentenceCount() + " sentences)")));
        b.append("</ul>");
        return new SeoPage("English dictation practice online — luyện nghe chép chính tả tiếng Anh",
                "Free English dictation exercises from IELTS listening and reading texts: listen sentence by sentence, type, and check every word.",
                "/dictation", true, List.of(), b.toString());
    }

    private SeoPage dictationOne(long id) {
        var d = dictation.detail(id);
        return new SeoPage(d.title() + " — English dictation exercise",
                "Dictation practice: " + d.title() + ". " + d.sentences().size() + " sentences, word-by-word checking.",
                "/dictation/" + id, true, List.of(),
                "<h1>" + esc(d.title()) + "</h1><p>Listen and type " + d.sentences().size() + " sentences from “" + esc(d.examTitle()) + "”.</p>");
    }

    private SeoPage guide(Guides.Guide g) {
        StringBuilder b = new StringBuilder("<h1>").append(esc(g.h1())).append("</h1>");
        g.paragraphs().forEach(p -> b.append("<p>").append(p).append("</p>"));   // trusted, written by us
        boolean vi = "vi".equals(g.lang());
        b.append(vi ? "<h2>Bài luyện tập</h2><ul>" : "<h2>Practice</h2><ul>");
        for (var r : related(g.related())) b.append(li(r.getKey(), r.getValue()));
        b.append(vi ? "</ul><h2>Câu hỏi thường gặp</h2>" : "</ul><h2>Frequently asked questions</h2>");
        List<Map<String, Object>> faq = new ArrayList<>();
        for (Guides.Faq f : g.faq()) {
            b.append("<h3>").append(esc(f.q())).append("</h3><p>").append(esc(f.a())).append("</p>");
            faq.add(Map.of("@type", "Question", "name", f.q(), "acceptedAnswer", Map.of("@type", "Answer", "text", f.a())));
        }
        return new SeoPage(g.title(), g.description(), "/" + g.slug(), true,
                List.of(ld(Map.of("@context", "https://schema.org", "@type", "FAQPage", "mainEntity", faq)),
                        breadcrumbs(List.of(Map.entry(g.h1(), "/" + g.slug())))),
                b.toString());
    }

    private SeoPage simple(String path, String title, String description) {
        return new SeoPage(title + " | GoIELTS", description, path, true, List.of(), "<h1>" + esc(title) + "</h1><p>" + esc(description) + "</p>");
    }

    // ---------------------------------------------------------------- data helpers (also used by GuideController)

    public List<Map.Entry<String, String>> related(String key) {
        List<Map.Entry<String, String>> out = new ArrayList<>();
        switch (key) {
            case "EXAM:READING" -> allExams(ExamType.IELTS, Skill.READING, 30).forEach(e -> out.add(Map.entry("/tests/" + e.slug(), e.title())));
            case "EXAM:LISTENING" -> allExams(ExamType.IELTS, Skill.LISTENING, 30).forEach(e -> out.add(Map.entry("/tests/" + e.slug(), e.title())));
            case "EXAM:TOEIC" -> allExams(ExamType.TOEIC, null, 30).forEach(e -> out.add(Map.entry("/tests/" + e.slug(), e.title())));
            case "TASK:WRITING" -> allTasks(PracticeSkill.WRITING).forEach(t -> out.add(Map.entry("/practice/" + t.slug(), t.title())));
            case "TASK:SPEAKING" -> allTasks(PracticeSkill.SPEAKING).forEach(t -> out.add(Map.entry("/practice/" + t.slug(), t.title())));
            default -> {
                allExams(ExamType.IELTS, null, 12).forEach(e -> out.add(Map.entry("/tests/" + e.slug(), e.title())));
                allTasks(null).stream().limit(8).forEach(t -> out.add(Map.entry("/practice/" + t.slug(), t.title())));
            }
        }
        return out;
    }

    List<ExamSummary> allExams(ExamType type, Skill skill, int max) {
        List<ExamSummary> out = new ArrayList<>();
        for (int page = 0; out.size() < max && page < 20; page++) {
            var r = exams.list(type, skill, null, null, page);
            out.addAll(r.items());
            if (page + 1 >= r.totalPages()) break;
        }
        return out.size() > max ? out.subList(0, max) : out;
    }

    List<TaskSummary> allTasks(PracticeSkill skill) {
        return skill == null
                ? java.util.stream.Stream.concat(practice.list(PracticeSkill.WRITING).stream(), practice.list(PracticeSkill.SPEAKING).stream()).toList()
                : practice.list(skill);
    }

    // ---------------------------------------------------------------- html helpers

    private void appendExamList(StringBuilder b, String heading, List<ExamSummary> list) {
        if (list.isEmpty()) return;
        b.append("<h2>").append(esc(heading)).append("</h2><ul>");
        list.forEach(e -> b.append(li("/tests/" + e.slug(), e.title() + " · " + e.questionCount() + " questions")));
        b.append("</ul>");
    }

    private String breadcrumbs(List<Map.Entry<String, String>> trail) {
        List<Map<String, Object>> items = new ArrayList<>();
        items.add(Map.of("@type", "ListItem", "position", 1, "name", "GoIELTS", "item", base + "/"));
        for (int i = 0; i < trail.size(); i++) {
            items.add(Map.of("@type", "ListItem", "position", i + 2, "name", trail.get(i).getKey(), "item", base + trail.get(i).getValue()));
        }
        return ld(Map.of("@context", "https://schema.org", "@type", "BreadcrumbList", "itemListElement", items));
    }

    private String ld(Object o) {
        try {
            // "</" must not appear inside a <script> block.
            return json.writeValueAsString(o).replace("</", "<\\/");
        } catch (Exception e) {
            return "{}";
        }
    }

    private static String li(String href, String text) {
        return "<li><a href=\"" + esc(href) + "\">" + esc(text) + "</a></li>";
    }

    static String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    /** Question prompts are stored as small HTML snippets; show them as text. */
    static String text(String html) {
        return html == null ? "" : esc(TAGS.matcher(html).replaceAll(" ").replace("&nbsp;", " ").replaceAll("\\s+", " ").strip());
    }

    /** Passages are our own HTML; strip anything executable as a precaution. */
    static String safe(String html) {
        Matcher m = SAFE_HTML.matcher(html);
        return m.replaceAll("");
    }

    static String clip(String s, int max) {
        String t = TAGS.matcher(s == null ? "" : s).replaceAll(" ").replaceAll("\\s+", " ").strip();
        return t.length() <= max ? t : t.substring(0, max - 1).replaceAll("\\s+\\S*$", "") + "…";
    }

    private static String normalise(String raw) {
        String p = raw == null || raw.isBlank() ? "/" : raw;
        int q = p.indexOf('?');
        if (q >= 0) p = p.substring(0, q);
        int h = p.indexOf('#');
        if (h >= 0) p = p.substring(0, h);
        try {
            p = java.net.URLDecoder.decode(p, java.nio.charset.StandardCharsets.UTF_8);
        } catch (IllegalArgumentException badEscape) {
            return "/";
        }
        if (!p.startsWith("/")) p = "/" + p;
        if (p.length() > 1 && p.endsWith("/")) p = p.substring(0, p.length() - 1);
        return p.length() > 300 ? p.substring(0, 300) : p;
    }
}
