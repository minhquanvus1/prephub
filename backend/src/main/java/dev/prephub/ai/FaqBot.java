package dev.prephub.ai;

import java.util.List;

/** Keyword answers used when no AI key is configured (or the AI call fails). Input is already lower case. */
final class FaqBot {

    private record Entry(List<String> keywords, String answer) {
    }

    private static final List<Entry> ENTRIES = List.of(
            new Entry(List.of("listening", "nghe"), """
                    Listening tips:
                    • Read the questions before the audio starts and underline the key words.
                    • Watch for distractors: speakers often correct themselves ("Thursday… no, sorry, Friday").
                    • Check spelling and word limits: "ONE WORD AND/OR A NUMBER" means "12" or "Thursday", not "on Thursday".
                    Try the IELTS Listening test on the Practice tests page."""),
            new Entry(List.of("writing", "essay", "task 1", "task 2", "viết", "bài luận"), """
                    Writing tips:
                    • Task 1 (20 min, 150+ words): write an overview of the main trends, then compare key numbers.
                    • Task 2 (40 min, 250+ words): state your position in the introduction, one main idea per paragraph, each with an example.
                    • Vary linking words (however, as a result, in contrast) and check articles and verb tenses.
                    Open a Writing task from the Practice tests page to get band feedback."""),
            new Entry(List.of("speaking", "speak", "cue card", "nói"), """
                    Speaking tips:
                    • Part 2: use the 1-minute preparation to note 3–4 keywords, not full sentences.
                    • Keep talking for the full 2 minutes: add an example, a feeling, or a comparison.
                    • Use a few precise words (persevere, breakthrough) instead of very common ones (good, nice).
                    Try a Speaking task on the Practice tests page — you can use your microphone."""),
            new Entry(List.of("reading", "đọc", "true false", "not given"), """
                    Reading tips:
                    • Skim the passage first (1–2 minutes), then scan for the key words in each question.
                    • TRUE = the text says it; FALSE = the text says the opposite; NOT GIVEN = the text doesn't say.
                    • Answers usually follow the order of the passage, except for matching questions."""),
            new Entry(List.of("band", "score", "điểm", "scale"), """
                    IELTS bands go from 0 to 9 in half bands. In Reading and Listening, the band comes from how many of the 40 questions you get right (for example about 30/40 ≈ band 7 in Listening).
                    Here, scores on mini tests are scaled estimates — useful for tracking progress, not official results."""),
            new Entry(List.of("plan", "roadmap", "lộ trình", "schedule", "study", "học"), """
                    A simple weekly plan:
                    • 3 days: one Reading or Listening test, then review every wrong answer.
                    • 2 days: one Writing task; rewrite your weakest paragraph using the feedback.
                    • 2 days: one Speaking cue card, recorded; listen back and note repeated words.
                    Keep a notebook of new words and review it for 10 minutes a day."""),
            new Entry(List.of("account", "sign up", "register", "login", "log in", "đăng ký", "đăng nhập", "password", "mật khẩu"), """
                    You can browse tests without an account. To take a test and save your results, click "Sign up free" at the top — it only needs an email and a password. Your results then appear under "My results"."""),
            new Entry(List.of("toeic"), """
                    TOEIC Listening & Reading has 200 questions in 2 hours, scored 10–990. Part 5 (incomplete sentences) rewards fast grammar decisions: look at the words around the blank first, and aim for about 20 seconds per question."""),
            new Entry(List.of("contact", "liên hệ", "email", "support", "hỗ trợ"), """
                    You can reach the GoIELTS team through the site owner's contact details. For problems with a test, tell us the test name and what happened."""),
            new Entry(List.of("hello", "chào"), """
                    Hi! I can help with IELTS and TOEIC preparation: tips for each skill, how band scores work, or a study plan. What would you like to work on?"""));

    private FaqBot() {
    }

    static String answer(String question) {
        for (Entry e : ENTRIES) {
            for (String k : e.keywords()) {
                if (question.contains(k)) return e.answer().strip();
            }
        }
        return """
                I can answer questions about Reading, Listening, Writing and Speaking, band scores, study plans and using the site. \
                Try asking "How do I improve my Listening?" or "What is a good weekly study plan?"
                (Full AI answers are switched off on this server.)""";
    }
}
