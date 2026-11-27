package dev.prephub.attempt;

import dev.prephub.exam.ExamDtos.SectionContent;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import dev.prephub.exam.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class AttemptDtos {

    private AttemptDtos() {
    }

    public record StartAttemptRequest(@NotNull Attempt.Mode mode,
                                      List<Long> sectionIds,
                                      @Min(1) @Max(300) Integer timeLimitMinutes) {
    }

    public record AnswerUpdate(@NotNull Long questionId,
                               @Size(max = 10) List<@Size(max = 500) String> answer,
                               boolean flagged) {
    }

    public record SaveAnswersRequest(@NotNull @Size(max = 200) List<@Valid AnswerUpdate> answers) {
    }

    public record SavedAnswer(long questionId, List<String> answer, boolean flagged) {
    }

    public record ExamRef(long id, String slug, String title, ExamType examType, Skill skill) {
    }

    public enum Outcome { CORRECT, WRONG, SKIPPED }

    public record ReviewItem(long questionId, int number, QuestionType type, List<String> given,
                             List<String> correctAnswer, Outcome outcome, String explanationHtml) {
    }

    public record TypeAccuracy(QuestionType type, long correct, long total) {
    }

    public record ResultView(int correctCount, int totalCount, int skippedCount, BigDecimal scaledScore,
                             int timeSpentSeconds, List<TypeAccuracy> byType, List<ReviewItem> review) {
    }

    /**
     * Everything the exam room or result page needs. {@code result} is null while the attempt is in progress,
     * so answers and explanations never reach the browser early.
     */
    public record AttemptView(long id, ExamRef exam, Attempt.Mode mode, Attempt.Status status,
                              Instant startedAt, Instant expiresAt, Instant serverNow,
                              List<SectionContent> sections, List<SavedAnswer> answers, ResultView result) {
    }

    public record AttemptSummary(long id, ExamRef exam, Attempt.Mode mode, Attempt.Status status,
                                 Instant startedAt, Instant submittedAt, Integer correctCount, Integer totalCount,
                                 BigDecimal scaledScore, Integer timeSpentSeconds) {
    }
}
