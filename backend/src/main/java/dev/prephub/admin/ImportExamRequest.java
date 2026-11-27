package dev.prephub.admin;

import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import dev.prephub.exam.Question.OptionItem;
import dev.prephub.exam.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** JSON format for importing one exam. See backend/src/main/resources/seed/*.json for examples. */
public record ImportExamRequest(
        @NotBlank @Size(max = 150) @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") String slug,
        @NotBlank @Size(max = 255) String title,
        @NotNull ExamType examType,
        @NotNull Skill skill,
        @Min(1) @Max(300) int durationMinutes,
        String description,
        @Size(max = 10) List<@NotBlank @Size(max = 50) String> tags,
        @NotEmpty List<@Valid ImportSection> sections) {

    public record ImportSection(
            @NotBlank String title,
            String instructions,
            String passageHtml,
            String audioKey,
            /** Text the browser reads aloud when there is no recorded audio. Lines can start with "Speaker: ". */
            String audioScript,
            @NotEmpty List<@Valid ImportGroup> groups) {
    }

    public record ImportGroup(
            String instructions,
            String sharedContentHtml,
            @NotEmpty List<@Valid ImportQuestion> questions) {
    }

    public record ImportQuestion(
            @NotNull @Min(1) Integer number,
            @NotNull QuestionType type,
            String promptHtml,
            List<OptionItem> options,
            @NotEmpty List<@NotBlank String> correctAnswer,
            String explanationHtml) {
    }
}
