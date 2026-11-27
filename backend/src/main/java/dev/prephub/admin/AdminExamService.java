package dev.prephub.admin;

import dev.prephub.admin.ImportExamRequest.ImportGroup;
import dev.prephub.admin.ImportExamRequest.ImportQuestion;
import dev.prephub.admin.ImportExamRequest.ImportSection;
import dev.prephub.common.Errors;
import dev.prephub.config.CacheConfig;
import dev.prephub.exam.Exam;
import dev.prephub.exam.ExamContentService;
import dev.prephub.exam.ExamDtos.ExamSummary;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.ExamRepository;
import dev.prephub.exam.Question;
import dev.prephub.exam.Question.OptionItem;
import dev.prephub.exam.QuestionGroup;
import dev.prephub.exam.QuestionType;
import dev.prephub.exam.Section;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AdminExamService {

    private final ExamRepository exams;
    private final ExamContentService content;

    public AdminExamService(ExamRepository exams, ExamContentService content) {
        this.exams = exams;
        this.content = content;
    }

    /** Validates the whole exam before saving anything. New exams start as DRAFT. */
    @Transactional
    public ExamSummary importExam(ImportExamRequest req) {
        if (exams.existsBySlug(req.slug())) throw Errors.conflict("Slug already exists: " + req.slug());

        Exam exam = new Exam(req.slug(), req.title().trim(), req.examType(), req.skill(), req.durationMinutes(), req.description());
        if (req.tags() != null) req.tags().forEach(t -> exam.getTags().add(t.trim().toLowerCase()));

        Set<Integer> numbers = new HashSet<>();
        int sectionPos = 0;
        for (ImportSection s : req.sections()) {
            Section section = new Section(++sectionPos, s.title(), s.instructions(), s.passageHtml(), s.audioKey(), s.audioScript());
            int groupPos = 0;
            for (ImportGroup g : s.groups()) {
                QuestionGroup group = new QuestionGroup(++groupPos, g.instructions(), g.sharedContentHtml());
                for (ImportQuestion q : g.questions()) {
                    if (!numbers.add(q.number())) throw Errors.badRequest("Duplicate question number " + q.number());
                    validate(q);
                    group.addQuestion(new Question(q.number(), q.type(), q.promptHtml(), q.options(),
                            q.correctAnswer(), q.explanationHtml()));
                }
                section.addGroup(group);
            }
            exam.addSection(section);
        }
        exam.setQuestionCount(numbers.size());
        return ExamSummary.of(exams.save(exam));
    }

    public record AdminExamRow(long id, String slug, String title, String examType, String skill, ExamStatus status,
                               int questionCount, int attemptCount, java.time.Instant createdAt) {
    }

    @Transactional(readOnly = true)
    public List<AdminExamRow> listAll() {
        return exams.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(e -> new AdminExamRow(e.getId(), e.getSlug(), e.getTitle(), e.getExamType().name(), e.getSkill().name(),
                        e.getStatus(), e.getQuestionCount(), e.getAttemptCount(), e.getCreatedAt()))
                .toList();
    }

    @CacheEvict(cacheNames = {CacheConfig.EXAM_LIST, CacheConfig.EXAM_DETAIL, CacheConfig.DICTATION_LIST, CacheConfig.DICTATION}, allEntries = true)
    @Transactional
    public ExamSummary setStatus(long examId, ExamStatus status) {
        Exam exam = exams.findById(examId).orElseThrow(() -> Errors.notFound("Exam"));
        exam.setStatus(status);
        content.evict(examId);
        return ExamSummary.of(exam);
    }

    private static void validate(ImportQuestion q) {
        String where = "Question " + q.number() + ": ";
        if (q.type() == QuestionType.FILL_BLANK) {
            if (q.options() != null && !q.options().isEmpty()) throw Errors.badRequest(where + "fill-blank questions have no options");
            return;
        }
        List<OptionItem> options = q.options() == null ? List.of() : q.options();
        if (options.size() < 2) throw Errors.badRequest(where + "needs at least 2 options");
        Set<String> keys = options.stream().map(o -> o.key() == null ? "" : o.key().trim().toUpperCase()).collect(Collectors.toSet());
        if (keys.contains("") || keys.size() != options.size()) throw Errors.badRequest(where + "option keys must be unique and non-empty");
        boolean allKnown = q.correctAnswer().stream().map(a -> a.trim().toUpperCase()).allMatch(keys::contains);
        if (!allKnown) throw Errors.badRequest(where + "correct answer must be one of the option keys");
        if (q.type() == QuestionType.SINGLE_CHOICE && q.correctAnswer().size() != 1) {
            throw Errors.badRequest(where + "single-choice needs exactly one correct answer");
        }
    }
}
