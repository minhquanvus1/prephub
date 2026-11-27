package dev.prephub.practice;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import dev.prephub.ai.AiClient;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Scores a Writing or Speaking answer. Uses AI when configured; otherwise (or if the AI reply can't be used)
 * a rule-based check of length, sentence variety, vocabulary range and linking words.
 *
 * <p>Feedback JSON: {source, overall, criteria:[{name, band, comment}], strengths[], improvements[],
 * corrections:[{original, better, why}], rewrite}
 */
@Service
public class FeedbackService {

    public record Scored(BigDecimal band, boolean ai, String feedbackJson) {
    }

    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}'’-]+");
    private static final List<String> LINKERS = List.of("however", "therefore", "moreover", "furthermore", "in addition",
            "as a result", "in contrast", "on the other hand", "for example", "for instance", "although", "whereas",
            "while", "because", "since", "consequently", "overall", "in conclusion", "firstly", "secondly", "finally",
            "in my view", "in my opinion", "similarly", "meanwhile", "nevertheless", "despite");
    private static final List<String> COMPLEX = List.of(" which ", " who ", " that ", " if ", " although ", " because ",
            " when ", " while ", " whereas ", " unless ", " would ", " had been ", " has been ");

    private final AiClient ai;
    private final ObjectMapper objectMapper;

    public FeedbackService(AiClient ai, ObjectMapper objectMapper) {
        this.ai = ai;
        this.objectMapper = objectMapper;
    }

    public static int countWords(String text) {
        return (int) WORD.matcher(text).results().count();
    }

    public boolean aiAvailable() {
        return ai.enabled();
    }

    /** @param useAi false when the learner's free AI allowance is used up */
    public Scored score(PracticeTask task, String text, int words, String customPrompt, boolean useAi) throws IOException {
        JsonNode prompt = objectMapper.readTree(task.getPrompt());
        if (useAi && ai.enabled() && words >= 20) {
            Optional<Scored> fromAi = ai.complete(systemPrompt(task), List.of(new AiClient.Message("user", userPrompt(task, prompt, text, words, customPrompt))), 3000)
                    .flatMap(this::parseAi);
            if (fromAi.isPresent()) return fromAi.get();
        }
        return rules(task, text, words);
    }

    // ---------------------------------------------------------------- AI

    private static String systemPrompt(PracticeTask task) {
        boolean writing = task.getSkill() == PracticeSkill.WRITING;
        String criteria = writing
                ? "\"Task Achievement\" (\"Task Response\" for Task 2), \"Coherence and Cohesion\", \"Lexical Resource\", \"Grammatical Range and Accuracy\""
                : "\"Fluency and Coherence\", \"Lexical Resource\", \"Grammatical Range and Accuracy\", \"Pronunciation\" (band null: it can't be judged from a transcript)";
        return """
                You are an experienced, fair IELTS %s examiner giving practice feedback to a learner.
                Score with the public IELTS band descriptors, in half bands from 0 to 9. Be honest: do not inflate scores.
                %s
                Reply with ONLY one JSON object, no markdown, in this exact shape:
                {"overall": number, "criteria": [{"name": string, "band": number|null, "comment": string}],
                 "strengths": [string], "improvements": [string],
                 "corrections": [{"original": string, "better": string, "why": string}],
                 "rewrite": string, "modelAnswer": string}
                Rules: criteria are, in order: %s. Comments are 1–2 sentences and quote the learner's words where useful.
                2–3 strengths, 3 concrete improvements, up to 5 corrections of real sentences from the answer (copy "original" exactly).
                "rewrite" is an improved version of the learner's weakest paragraph (or 3–4 sentences for speaking), keeping their ideas.
                "modelAnswer" is a natural band 8 answer to the same task (for multi-question speaking, answer each question briefly).
                "overall" is the mean of the scored criteria rounded to the nearest half band."""
                .formatted(writing ? "Writing" : "Speaking",
                        writing ? "Answers under the minimum word count lose marks in Task Achievement/Response."
                                : "The answer is a speech-to-text transcript, so ignore punctuation and capitalisation.",
                        criteria);
    }

    private static String userPrompt(PracticeTask task, JsonNode prompt, String text, int words, String customPrompt) {
        StringBuilder p = new StringBuilder();
        p.append(task.getSkill() == PracticeSkill.WRITING ? "IELTS Writing " : "IELTS Speaking ").append(task.getPart()).append("\n\nTask:\n")
                .append(customPrompt != null && !customPrompt.isBlank() ? customPrompt.strip() : prompt.path("text").asText()).append('\n');
        prompt.path("questions").forEach(q -> p.append("- ").append(q.asText()).append('\n'));
        prompt.path("bullets").forEach(b -> p.append("- ").append(b.asText()).append('\n'));
        if (prompt.hasNonNull("finale")) p.append(prompt.path("finale").asText()).append('\n');
        JsonNode chart = prompt.path("chart");
        if (chart.isObject()) {
            p.append("\nChart data (").append(chart.path("title").asText()).append(", unit ").append(chart.path("unit").asText()).append("):\n");
            JsonNode cats = chart.path("categories");
            for (JsonNode s : chart.path("series")) {
                p.append(s.path("label").asText()).append(": ");
                for (int i = 0; i < cats.size(); i++) {
                    p.append(cats.get(i).asText()).append(' ').append(s.path("values").path(i).asText()).append(i + 1 < cats.size() ? ", " : "\n");
                }
            }
        }
        if (task.getMinWords() > 0) p.append("\nMinimum words: ").append(task.getMinWords());
        p.append("\nLearner's answer (").append(words).append(" words):\n<<<\n").append(text).append("\n>>>");
        return p.toString();
    }

    private Optional<Scored> parseAi(String reply) {
        try {
            int start = reply.indexOf('{'), end = reply.lastIndexOf('}');
            if (start < 0 || end <= start) return Optional.empty();
            JsonNode root = objectMapper.readTree(reply.substring(start, end + 1));
            ArrayNode criteria = objectMapper.createArrayNode();
            for (JsonNode c : root.path("criteria")) {
                ObjectNode n = criteria.addObject();
                n.put("name", c.path("name").asText());
                if (c.path("band").isNumber()) n.put("band", half(c.path("band").asDouble()));
                else n.putNull("band");
                n.put("comment", c.path("comment").asText(""));
            }
            if (criteria.isEmpty() || !root.path("overall").isNumber()) return Optional.empty();
            double overall = half(root.path("overall").asDouble());
            ObjectNode fb = objectMapper.createObjectNode();
            fb.put("source", "ai");
            fb.put("overall", overall);
            fb.set("criteria", criteria);
            fb.set("strengths", strings(root.path("strengths")));
            fb.set("improvements", strings(root.path("improvements")));
            ArrayNode corrections = objectMapper.createArrayNode();
            for (JsonNode c : root.path("corrections")) {
                if (c.path("original").asText("").isBlank()) continue;
                corrections.addObject().put("original", c.path("original").asText())
                        .put("better", c.path("better").asText()).put("why", c.path("why").asText(""));
            }
            fb.set("corrections", corrections);
            fb.put("rewrite", root.path("rewrite").asText(null));
            fb.put("modelAnswer", root.path("modelAnswer").asText(null));
            return Optional.of(new Scored(BigDecimal.valueOf(overall).setScale(1, RoundingMode.HALF_UP), true, objectMapper.writeValueAsString(fb)));
        } catch (IOException e) {
            return Optional.empty();
        }
    }

    private ArrayNode strings(JsonNode node) {
        ArrayNode out = objectMapper.createArrayNode();
        node.forEach(n -> {
            if (n.isTextual() && !n.asText().isBlank()) out.add(n.asText());
        });
        return out;
    }

    private static double half(double band) {
        return Math.max(0, Math.min(9, Math.round(band * 2) / 2.0));
    }

    // ---------------------------------------------------------------- rule-based fallback

    private Scored rules(PracticeTask task, String text, int words) throws IOException {
        boolean writing = task.getSkill() == PracticeSkill.WRITING;
        String lower = " " + text.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ") + " ";
        List<String> tokens = WORD.matcher(lower).results().map(m -> m.group()).toList();
        Set<String> unique = new HashSet<>(tokens);
        double diversity = tokens.isEmpty() ? 0 : (double) unique.size() / Math.sqrt(2.0 * tokens.size()); // Guiraud-style, length-stable
        long longWords = tokens.stream().filter(t -> t.length() >= 8).count();
        String[] sentences = Arrays.stream(text.split("[.!?]+")).map(String::strip).filter(s -> !s.isEmpty()).toArray(String[]::new);
        double avgSentence = sentences.length == 0 ? words : (double) words / sentences.length;
        long linkers = LINKERS.stream().filter(l -> lower.contains(" " + l + " ") || lower.contains(" " + l + ",")).count();
        long complex = COMPLEX.stream().filter(lower::contains).count();
        int paragraphs = (int) Arrays.stream(text.split("\\n\\s*\\n")).filter(p -> !p.isBlank()).count();
        int target = writing ? task.getMinWords() : Math.max(task.getMinWords(), 180);
        double lengthRatio = target == 0 ? 1 : Math.min(1.2, (double) words / target);

        double lexical = Math.min(7.0, clamp(3.5 + diversity * 0.55 + Math.min(1.0, longWords / Math.max(1.0, words * 0.12))));
        double grammar = clamp(4 + Math.min(1.5, complex * 0.3) + (avgSentence >= 10 && avgSentence <= 25 ? 1 : 0) - (sentences.length <= 1 && words > 40 ? 1 : 0));
        double cohesion = clamp(4 + Math.min(1.5, linkers * 0.35) + (writing ? (paragraphs >= 3 ? 1 : paragraphs == 2 ? 0.5 : 0) : (sentences.length >= 6 ? 1 : 0)));
        double first = clamp(3.5 + lengthRatio * 2.5);

        ArrayNode criteria = objectMapper.createArrayNode();
        ArrayNode strengths = objectMapper.createArrayNode();
        ArrayNode improvements = objectMapper.createArrayNode();
        double overall;
        if (writing) {
            String taName = "Task 2".equalsIgnoreCase(task.getPart()) ? "Task Response" : "Task Achievement";
            criterion(criteria, taName, first, words >= task.getMinWords()
                    ? "Your answer meets the %d-word minimum (%d words). The quick check can't judge how well you covered the task.".formatted(task.getMinWords(), words)
                    : "Your answer has %d words, below the %d-word minimum, which lowers this score in the real exam.".formatted(words, task.getMinWords()));
            criterion(criteria, "Coherence and Cohesion", cohesion, "%d paragraph(s) and %d different linking phrase(s) found.".formatted(paragraphs, linkers));
            criterion(criteria, "Lexical Resource", lexical, "%d different words out of %d; %d longer, more precise words.".formatted(unique.size(), tokens.size(), longWords));
            criterion(criteria, "Grammatical Range and Accuracy", grammar, "Average sentence length is %.0f words, with %d kinds of complex structure (relative clauses, conditionals, etc.).".formatted(avgSentence, complex));
            overall = half((first + cohesion + lexical + grammar) / 4);
            if (paragraphs < 3) improvements.add("Organise your answer into clear paragraphs: introduction" + ("Task 1".equalsIgnoreCase(task.getPart()) ? ", overview, details." : ", two body paragraphs, conclusion."));
            if (linkers < 4) improvements.add("Use more varied linking words, such as however, as a result, in contrast, for example.");
            if (words < task.getMinWords()) improvements.add("Write at least %d words: you were %d words short.".formatted(task.getMinWords(), task.getMinWords() - words));
            if ("Task 1".equalsIgnoreCase(task.getPart()) && !lower.contains("overall")) improvements.add("Add an overview sentence starting with \"Overall,\" that states the main trends.");
        } else {
            criterion(criteria, "Fluency and Coherence", clamp((first + cohesion) / 2), "About %d words; a full 2-minute answer is usually 200–300 words. %d linking phrase(s) found.".formatted(words, linkers));
            criterion(criteria, "Lexical Resource", lexical, "%d different words out of %d.".formatted(unique.size(), tokens.size()));
            criterion(criteria, "Grammatical Range and Accuracy", grammar, "%d kinds of complex structure found (relative clauses, conditionals, perfect tenses).".formatted(complex));
            ObjectNode pron = criteria.addObject();
            pron.put("name", "Pronunciation");
            pron.putNull("band");
            pron.put("comment", "Pronunciation can't be judged from text. Record yourself and listen for word stress and clear endings.");
            overall = half((clamp((first + cohesion) / 2) + lexical + grammar) / 3);
            if (words < 180) improvements.add("Keep talking for the full two minutes: add an example, a feeling, or a comparison before you stop.");
            if (linkers < 3) improvements.add("Signpost your story: first of all, after that, the main reason was, looking back.");
        }
        overall = Math.min(overall, 7.0); // a word-count check can't recognise a band 8–9 answer
        // Like the real exam, a clearly short answer can't score well overall.
        if (target > 0 && words < target) overall = Math.min(overall, words < target * 0.6 ? 5.0 : 6.0);
        if (diversity > 6) strengths.add("You use a good range of different words.");
        if (linkers >= 4) strengths.add("You connect your ideas with varied linking words.");
        if (words >= target && target > 0) strengths.add("Your answer is a full length.");
        if (complex >= 4) strengths.add("You mix simple and complex sentences.");
        if (strengths.isEmpty()) strengths.add("You completed the task — reviewing it with the points below is the fastest way to improve.");
        if (improvements.size() < 3) improvements.add("Replace common words (good, big, a lot of) with precise ones (beneficial, substantial, a significant number of).");
        if (improvements.size() < 3) improvements.add("Compare your answer with the model answer below and note one phrase to reuse.");

        ObjectNode fb = objectMapper.createObjectNode();
        fb.put("source", "rules");
        fb.put("overall", overall);
        fb.set("criteria", criteria);
        fb.set("strengths", strengths);
        fb.set("improvements", improvements);
        fb.set("corrections", objectMapper.createArrayNode());
        fb.putNull("rewrite");
        return new Scored(BigDecimal.valueOf(overall).setScale(1, RoundingMode.HALF_UP), false, objectMapper.writeValueAsString(fb));
    }

    private static void criterion(ArrayNode out, String name, double band, String comment) {
        out.addObject().put("name", name).put("band", half(band)).put("comment", comment);
    }

    private static double clamp(double band) {
        return Math.max(3.0, Math.min(7.5, band));
    }
}
