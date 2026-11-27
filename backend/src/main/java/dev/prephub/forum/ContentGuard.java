package dev.prephub.forum;

import dev.prephub.ai.AiClient;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * First-line check for forum posts: is it about English/IELTS, and is it spam? It never publishes anything by itself —
 * it only labels the post for the moderator (and blocks obvious spam outright). With AI switched on, the AI decides
 * the label; otherwise a keyword check does.
 */
@Component
public class ContentGuard {

    public enum Verdict { ON_TOPIC, LIKELY_OFF_TOPIC, SPAM }

    private static final Pattern URL = Pattern.compile("(https?://|www\\.)\\S+", Pattern.CASE_INSENSITIVE);
    private static final Pattern PHONE = Pattern.compile("(\\+?84|0)[\\s.-]?\\d{2,3}[\\s.-]?\\d{3}[\\s.-]?\\d{3,4}");
    private static final List<String> SPAM_WORDS = List.of("casino", "betting", "cá cược", "nhà cái", "loan", "vay tiền", "crypto",
            "forex", "viagra", "giảm cân", "kiếm tiền online", "make money fast", "zalo me", "inbox mình", "telegram");
    private static final List<String> TOPIC_WORDS = List.of("ielts", "toeic", "english", "tiếng anh", "band", "listening", "reading",
            "writing", "speaking", "grammar", "vocabulary", "vocab", "pronunciation", "essay", "task 1", "task 2", "part 1", "part 2",
            "part 3", "cue card", "exam", "test", "study", "học", "luyện", "từ vựng", "ngữ pháp", "phát âm", "word", "sentence",
            "tense", "verb", "noun", "adjective", "idiom", "phrase", "accent", "spelling", "paraphrase", "score", "điểm", "đề",
            "british council", "idp", "cefr", "b1", "b2", "c1", "c2", "dictation", "shadowing", "collocation");

    private final AiClient ai;

    public ContentGuard(AiClient ai) {
        this.ai = ai;
    }

    public Verdict check(String title, String body) {
        String text = ((title == null ? "" : title) + "\n" + body).toLowerCase(Locale.ROOT);
        long links = URL.matcher(text).results().count();
        if (links > 2 || PHONE.matcher(text).find() || SPAM_WORDS.stream().anyMatch(text::contains)) return Verdict.SPAM;
        if (ai.enabled()) {
            var answer = ai.complete("""
                            You moderate the forum of an IELTS/English-learning website. Classify the post with exactly one word:
                            ON_TOPIC (about learning English, IELTS/TOEIC, studying, exams or the site),
                            LIKELY_OFF_TOPIC (unrelated to English learning), or
                            SPAM (advertising, scams, contact details for selling, abuse).""",
                    List.of(new AiClient.Message("user", text.length() > 3000 ? text.substring(0, 3000) : text)), 5);
            if (answer.isPresent()) {
                String a = answer.get().toUpperCase(Locale.ROOT);
                if (a.contains("SPAM")) return Verdict.SPAM;
                if (a.contains("OFF")) return Verdict.LIKELY_OFF_TOPIC;
                if (a.contains("ON_TOPIC")) return Verdict.ON_TOPIC;
            }
        }
        return TOPIC_WORDS.stream().anyMatch(text::contains) ? Verdict.ON_TOPIC : Verdict.LIKELY_OFF_TOPIC;
    }
}
