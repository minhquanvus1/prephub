package dev.prephub.scoring;

import dev.prephub.exam.QuestionType;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** Pure grading rules. No Spring, no I/O, so it is trivial to unit test. */
public final class Grader {

    private Grader() {
    }

    public static boolean isCorrect(QuestionType type, List<String> correct, List<String> given) {
        if (given == null || given.isEmpty() || correct == null || correct.isEmpty()) {
            return false;
        }
        return switch (type) {
            case SINGLE_CHOICE -> given.size() == 1 && optionKey(given.get(0)).equals(optionKey(correct.get(0)));
            case MULTI_CHOICE -> keySet(given).equals(keySet(correct));
            case FILL_BLANK -> {
                if (given.size() != 1) yield false;
                String answer = normalizeText(given.get(0));
                yield !answer.isEmpty() && correct.stream().map(Grader::normalizeText).anyMatch(answer::equals);
            }
        };
    }

    static String optionKey(String s) {
        return s == null ? "" : s.trim().toUpperCase(Locale.ROOT);
    }

    static String normalizeText(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static Set<String> keySet(List<String> values) {
        return values.stream().map(Grader::optionKey).filter(v -> !v.isEmpty()).collect(Collectors.toSet());
    }
}
