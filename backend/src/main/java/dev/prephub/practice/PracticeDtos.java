package dev.prephub.practice;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public final class PracticeDtos {

    private PracticeDtos() {
    }

    public record TaskSummary(long id, String slug, String title, PracticeSkill skill, String part,
                              int durationMinutes, int minWords, String description, String kind, String category, int questionCount) {
        public static TaskSummary of(PracticeTask t) {
            return new TaskSummary(t.getId(), t.getSlug(), t.getTitle(), t.getSkill(), t.getPart(),
                    t.getDurationMinutes(), t.getMinWords(), t.getDescription(), t.getKind(), t.getCategory(), t.getQuestionCount());
        }
    }

    /** The model answer is only revealed with a submission, so it is not part of the task detail. */
    public record TaskDetail(TaskSummary task, JsonNode prompt) {
    }

    public record SubmitRequest(@NotBlank @Size(max = 20_000) String text, @Min(0) @Max(10_800) int secondsSpent,
                                /** Only for "custom" tasks: the learner's own question or essay prompt. */
                                @Size(max = 2_000) String customPrompt) {
    }

    public record SubmissionView(long id, TaskSummary task, JsonNode prompt, String customPrompt, String answerText, int wordCount,
                                 int secondsSpent, BigDecimal band, boolean aiScored, JsonNode feedback,
                                 String modelAnswer, Instant createdAt) {
    }

    public record SubmissionSummary(long id, String taskSlug, String taskTitle, PracticeSkill skill, String part,
                                    BigDecimal band, boolean aiScored, int wordCount, Instant createdAt) {
        public static SubmissionSummary of(TaskSubmission s) {
            PracticeTask t = s.getTask();
            return new SubmissionSummary(s.getId(), t.getSlug(), t.getTitle(), t.getSkill(), t.getPart(),
                    s.getBand(), s.isAiScored(), s.getWordCount(), s.getCreatedAt());
        }
    }
}
