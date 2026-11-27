package dev.prephub.scoring;

import dev.prephub.exam.QuestionType;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GraderTest {

    @Test
    void singleChoiceIgnoresCaseAndSpaces() {
        assertThat(Grader.isCorrect(QuestionType.SINGLE_CHOICE, List.of("B"), List.of(" b "))).isTrue();
        assertThat(Grader.isCorrect(QuestionType.SINGLE_CHOICE, List.of("B"), List.of("C"))).isFalse();
        assertThat(Grader.isCorrect(QuestionType.SINGLE_CHOICE, List.of("B"), List.of("B", "C"))).isFalse();
    }

    @Test
    void multiChoiceNeedsExactSetInAnyOrder() {
        assertThat(Grader.isCorrect(QuestionType.MULTI_CHOICE, List.of("A", "C"), List.of("c", "A"))).isTrue();
        assertThat(Grader.isCorrect(QuestionType.MULTI_CHOICE, List.of("A", "C"), List.of("A"))).isFalse();
        assertThat(Grader.isCorrect(QuestionType.MULTI_CHOICE, List.of("A", "C"), List.of("A", "C", "D"))).isFalse();
    }

    @Test
    void fillBlankMatchesAnyAcceptedAnswer() {
        List<String> accepted = List.of("solar panels", "solar panel");
        assertThat(Grader.isCorrect(QuestionType.FILL_BLANK, accepted, List.of("  Solar   Panels "))).isTrue();
        assertThat(Grader.isCorrect(QuestionType.FILL_BLANK, accepted, List.of("solar panel"))).isTrue();
        assertThat(Grader.isCorrect(QuestionType.FILL_BLANK, accepted, List.of("panels"))).isFalse();
        assertThat(Grader.isCorrect(QuestionType.FILL_BLANK, accepted, List.of("   "))).isFalse();
    }

    @Test
    void emptyOrMissingAnswerIsWrong() {
        assertThat(Grader.isCorrect(QuestionType.SINGLE_CHOICE, List.of("A"), List.of())).isFalse();
        assertThat(Grader.isCorrect(QuestionType.SINGLE_CHOICE, List.of("A"), null)).isFalse();
    }

    @Test
    void scaleTableNormalisesShortTests() {
        ScaleTable table = new ScaleTable(List.of(
                new ScaleTable.Row(30, 40, new BigDecimal("7.0")),
                new ScaleTable.Row(0, 29, new BigDecimal("5.0"))));
        assertThat(table.scale(35, 40)).isEqualByComparingTo("7.0");
        assertThat(table.scale(8, 10)).isEqualByComparingTo("7.0");   // 8/10 -> 32/40
        assertThat(table.scale(5, 10)).isEqualByComparingTo("5.0");   // 5/10 -> 20/40
        assertThat(table.scale(0, 0)).isNull();
    }
}
