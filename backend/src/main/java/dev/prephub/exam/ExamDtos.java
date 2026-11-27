package dev.prephub.exam;

import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import dev.prephub.exam.Question.OptionItem;

import java.util.List;

public final class ExamDtos {

    private ExamDtos() {
    }

    public record ExamSummary(long id, String slug, String title, ExamType examType, Skill skill,
                              int durationMinutes, int questionCount, int attemptCount, List<String> tags,
                              double ratingAvg, int ratingCount) {
        public static ExamSummary of(Exam e) {
            return new ExamSummary(e.getId(), e.getSlug(), e.getTitle(), e.getExamType(), e.getSkill(),
                    e.getDurationMinutes(), e.getQuestionCount(), e.getAttemptCount(), List.copyOf(e.getTags()),
                    e.getRatingAvg(), e.getRatingCount());
        }
    }

    public record SectionInfo(long id, int position, String title, int questionCount) {
    }

    public record ExamDetail(ExamSummary exam, String description, List<SectionInfo> sections) {
    }

    // ---- Content shown in the exam room. Deliberately has NO correct answers or explanations. ----

    public record QuestionContent(long id, int number, QuestionType type, String promptHtml, List<OptionItem> options) {
    }

    public record GroupContent(long id, int position, String instructions, String sharedContentHtml,
                               List<QuestionContent> questions) {
    }

    public record SectionContent(long id, int position, String title, String instructions, String passageHtml,
                                 String audioUrl, String audioScript, List<GroupContent> groups) {
    }

    public record ExamContent(long examId, List<SectionContent> sections) {
    }
}
