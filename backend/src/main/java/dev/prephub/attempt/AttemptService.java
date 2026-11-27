package dev.prephub.attempt;

import dev.prephub.attempt.AttemptDtos.AttemptSummary;
import dev.prephub.attempt.AttemptDtos.AttemptView;
import dev.prephub.attempt.AttemptDtos.ExamRef;
import dev.prephub.attempt.AttemptDtos.Outcome;
import dev.prephub.attempt.AttemptDtos.ResultView;
import dev.prephub.attempt.AttemptDtos.ReviewItem;
import dev.prephub.attempt.AttemptDtos.SaveAnswersRequest;
import dev.prephub.attempt.AttemptDtos.SavedAnswer;
import dev.prephub.attempt.AttemptDtos.StartAttemptRequest;
import dev.prephub.attempt.AttemptDtos.TypeAccuracy;
import dev.prephub.common.Errors;
import dev.prephub.common.PageResponse;
import dev.prephub.config.AppProperties;
import dev.prephub.exam.Exam;
import dev.prephub.exam.ExamContentService;
import dev.prephub.exam.ExamDtos.ExamContent;
import dev.prephub.exam.ExamDtos.SectionContent;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.ExamRepository;
import dev.prephub.exam.Question;
import dev.prephub.exam.QuestionRepository;
import dev.prephub.exam.QuestionType;
import dev.prephub.scoring.Grader;
import dev.prephub.scoring.ScoringService;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AttemptService {

    private static final int HISTORY_PAGE_SIZE = 20;

    private final AttemptRepository attempts;
    private final AttemptAnswerRepository answers;
    private final ExamRepository exams;
    private final QuestionRepository questions;
    private final ExamContentService content;
    private final ScoringService scoring;
    private final AttemptAnswerWriter answerWriter;
    private final AttemptCounter counter;
    private final AppProperties props;

    public AttemptService(AttemptRepository attempts, AttemptAnswerRepository answers, ExamRepository exams,
                          QuestionRepository questions, ExamContentService content, ScoringService scoring,
                          AttemptAnswerWriter answerWriter, AttemptCounter counter, AppProperties props) {
        this.attempts = attempts;
        this.answers = answers;
        this.exams = exams;
        this.questions = questions;
        this.content = content;
        this.scoring = scoring;
        this.answerWriter = answerWriter;
        this.counter = counter;
        this.props = props;
    }

    @Transactional
    public AttemptView start(long userId, String slug, StartAttemptRequest req) {
        Exam exam = exams.findBySlugAndStatus(slug, ExamStatus.PUBLISHED).orElseThrow(() -> Errors.notFound("Exam"));
        ExamContent examContent = content.load(exam.getId());
        Set<Long> allSections = examContent.sections().stream()
                .map(SectionContent::id).collect(Collectors.toCollection(LinkedHashSet::new));

        Set<Long> chosen = allSections;
        if (req.mode() == Attempt.Mode.PRACTICE && req.sectionIds() != null && !req.sectionIds().isEmpty()) {
            chosen = new LinkedHashSet<>(req.sectionIds());
            if (!allSections.containsAll(chosen)) throw Errors.badRequest("Unknown section for this exam");
        }

        Instant now = Instant.now();
        Instant expiresAt = switch (req.mode()) {
            case FULL -> now.plus(Duration.ofMinutes(exam.getDurationMinutes()));
            case PRACTICE -> req.timeLimitMinutes() == null ? null : now.plus(Duration.ofMinutes(req.timeLimitMinutes()));
        };

        Attempt attempt = attempts.save(new Attempt(userId, exam, req.mode(), chosen, now, expiresAt));
        counter.increment(exam.getId());
        return view(attempt, examContent, List.of(), null);
    }

    @Transactional
    public AttemptView get(long userId, long attemptId) {
        Attempt attempt = owned(userId, attemptId, false);
        if (attempt.isOpen() && attempt.isPastDeadline(Instant.now(), props.attempt().graceSeconds())) {
            attempt = owned(userId, attemptId, true);
            if (attempt.isOpen()) finalizeAttempt(attempt, Attempt.Status.EXPIRED);
        }
        return fullView(attempt);
    }

    /**
     * Autosave hot path: 2 SQL round trips, no entity loading (see {@link AttemptAnswerWriter}).
     * Throwing after the upsert rolls the whole batch back.
     */
    @Transactional
    public void saveAnswers(long userId, long attemptId, SaveAnswersRequest req) {
        if (req.answers().isEmpty()) return;
        if (!answerWriter.lockOpenAttempt(userId, attemptId, props.attempt().graceSeconds())) {
            // Slow path, only to pick the right error.
            Attempt attempt = owned(userId, attemptId, false);
            throw Errors.conflict(attempt.isOpen() ? "Time is up" : "This attempt has already been submitted");
        }
        Map<Long, AttemptAnswerWriter.Row> unique = new LinkedHashMap<>(); // last update per question wins
        for (var update : req.answers()) {
            unique.put(update.questionId(), new AttemptAnswerWriter.Row(update.questionId(), clean(update.answer()), update.flagged()));
        }
        int written = answerWriter.upsert(attemptId, List.copyOf(unique.values()));
        if (written != unique.size()) throw Errors.badRequest("Some questions are not part of this attempt");
    }

    /** Idempotent: submitting an already-finished attempt just returns its result. */
    @Transactional
    public AttemptView submit(long userId, long attemptId) {
        Attempt attempt = owned(userId, attemptId, true);
        if (attempt.isOpen()) finalizeAttempt(attempt, Attempt.Status.SUBMITTED);
        return fullView(attempt);
    }

    /** Used by the expiry job. Locks the row and re-checks, so it is safe with several API replicas. */
    @Transactional
    public void expireIfOverdue(long attemptId) {
        attempts.findByIdForUpdate(attemptId)
                .filter(Attempt::isOpen)
                .filter(a -> a.isPastDeadline(Instant.now(), props.attempt().graceSeconds()))
                .ifPresent(a -> finalizeAttempt(a, Attempt.Status.EXPIRED));
    }

    @Transactional(readOnly = true)
    public PageResponse<AttemptSummary> history(long userId, Long examId, int page) {
        var pageable = PageRequest.of(Math.max(0, page), HISTORY_PAGE_SIZE);
        var result = examId == null
                ? attempts.findByUserIdOrderByStartedAtDesc(userId, pageable)
                : attempts.findByUserIdAndExamIdOrderByStartedAtDesc(userId, examId, pageable);
        return PageResponse.of(result, a -> new AttemptSummary(a.getId(), examRef(a.getExam()), a.getMode(), a.getStatus(),
                a.getStartedAt(), a.getSubmittedAt(), a.getCorrectCount(), a.getTotalCount(),
                a.getScaledScore(), a.getTimeSpentSeconds()));
    }

    // ---------------------------------------------------------------------------------------------

    private void finalizeAttempt(Attempt attempt, Attempt.Status finalStatus) {
        List<Question> qs = questions.findBySectionIds(attempt.getSectionIds());
        Map<Long, AttemptAnswer> byQuestion = answers.findByAttemptId(attempt.getId()).stream()
                .collect(Collectors.toMap(AttemptAnswer::getQuestionId, Function.identity()));

        int correct = 0;
        List<AttemptAnswer> rows = new ArrayList<>();
        for (Question q : qs) {
            // Create a row for unanswered questions too, so stats count them as wrong.
            AttemptAnswer row = byQuestion.computeIfAbsent(q.getId(), qid -> new AttemptAnswer(attempt.getId(), qid));
            boolean ok = Grader.isCorrect(q.getType(), q.getCorrectAnswer(), row.getAnswer());
            row.setCorrect(ok);
            if (ok) correct++;
            rows.add(row);
        }
        answers.saveAll(rows);

        Exam exam = attempt.getExam();
        BigDecimal scaled = scoring.scale(exam.getExamType(), exam.getSkill(), correct, qs.size());
        attempt.finish(finalStatus, Instant.now(), correct, qs.size(), scaled);
    }

    private AttemptView fullView(Attempt attempt) {
        ExamContent examContent = content.load(attempt.getExam().getId());
        List<AttemptAnswer> rows = answers.findByAttemptId(attempt.getId());
        ResultView result = attempt.isOpen() ? null : result(attempt, rows);
        return view(attempt, examContent, rows, result);
    }

    private AttemptView view(Attempt attempt, ExamContent examContent, List<AttemptAnswer> rows, ResultView result) {
        List<SectionContent> sections = examContent.sections().stream()
                .filter(s -> attempt.getSectionIds().contains(s.id()))
                .toList();
        List<SavedAnswer> saved = rows.stream()
                .map(r -> new SavedAnswer(r.getQuestionId(), r.getAnswer(), r.isFlagged()))
                .toList();
        return new AttemptView(attempt.getId(), examRef(attempt.getExam()), attempt.getMode(), attempt.getStatus(),
                attempt.getStartedAt(), attempt.getExpiresAt(), Instant.now(), sections, saved, result);
    }

    private ResultView result(Attempt attempt, List<AttemptAnswer> rows) {
        Map<Long, AttemptAnswer> byQuestion = rows.stream()
                .collect(Collectors.toMap(AttemptAnswer::getQuestionId, Function.identity()));
        List<Question> qs = questions.findBySectionIds(attempt.getSectionIds());

        Map<QuestionType, long[]> byType = new EnumMap<>(QuestionType.class);
        List<ReviewItem> review = new ArrayList<>();
        int skipped = 0;
        for (Question q : qs) {
            AttemptAnswer row = byQuestion.get(q.getId());
            List<String> given = row == null ? List.of() : row.getAnswer();
            boolean blank = given.stream().allMatch(s -> s == null || s.isBlank());
            boolean ok = row != null && Boolean.TRUE.equals(row.getCorrect());
            Outcome outcome = ok ? Outcome.CORRECT : blank ? Outcome.SKIPPED : Outcome.WRONG;
            if (outcome == Outcome.SKIPPED) skipped++;

            long[] counts = byType.computeIfAbsent(q.getType(), t -> new long[2]);
            if (ok) counts[0]++;
            counts[1]++;

            review.add(new ReviewItem(q.getId(), q.getNumber(), q.getType(), given, q.getCorrectAnswer(), outcome,
                    q.getExplanationHtml()));
        }
        List<TypeAccuracy> accuracy = byType.entrySet().stream()
                .map(e -> new TypeAccuracy(e.getKey(), e.getValue()[0], e.getValue()[1]))
                .toList();
        return new ResultView(
                attempt.getCorrectCount() == null ? 0 : attempt.getCorrectCount(),
                attempt.getTotalCount() == null ? qs.size() : attempt.getTotalCount(),
                skipped, attempt.getScaledScore(),
                attempt.getTimeSpentSeconds() == null ? 0 : attempt.getTimeSpentSeconds(),
                accuracy, review);
    }

    private Attempt owned(long userId, long attemptId, boolean lock) {
        var found = lock ? attempts.findByIdForUpdate(attemptId) : attempts.findById(attemptId);
        // 404 (not 403) for other users' attempts, so ids can't be probed.
        return found.filter(a -> a.getUserId() == userId).orElseThrow(() -> Errors.notFound("Attempt"));
    }

    private static List<String> clean(List<String> raw) {
        if (raw == null) return List.of();
        return raw.stream().filter(s -> s != null && !s.isBlank()).map(String::trim).toList();
    }

    private static ExamRef examRef(Exam e) {
        return new ExamRef(e.getId(), e.getSlug(), e.getTitle(), e.getExamType(), e.getSkill());
    }
}
