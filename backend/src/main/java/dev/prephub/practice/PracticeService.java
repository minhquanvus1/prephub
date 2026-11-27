package dev.prephub.practice;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.common.Errors;
import dev.prephub.common.PageResponse;
import dev.prephub.practice.PracticeDtos.SubmissionSummary;
import dev.prephub.practice.PracticeDtos.SubmissionView;
import dev.prephub.practice.PracticeDtos.SubmitRequest;
import dev.prephub.practice.PracticeDtos.TaskDetail;
import dev.prephub.practice.PracticeDtos.TaskSummary;
import dev.prephub.config.CacheConfig;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;

@Service
public class PracticeService {

    private final PracticeTaskRepository tasks;
    private final TaskSubmissionRepository submissions;
    private final FeedbackService feedback;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate tx;
    private final AiQuota quota;

    public PracticeService(PracticeTaskRepository tasks, TaskSubmissionRepository submissions, FeedbackService feedback,
                           ObjectMapper objectMapper, TransactionTemplate tx, AiQuota quota) {
        this.quota = quota;
        this.tasks = tasks;
        this.submissions = submissions;
        this.feedback = feedback;
        this.objectMapper = objectMapper;
        this.tx = tx;
    }

    @Cacheable(cacheNames = CacheConfig.TASK_LIST, key = "#skill == null ? 'ALL' : #skill.name()")
    @Transactional(readOnly = true)
    public List<TaskSummary> list(PracticeSkill skill) {
        var found = skill == null ? tasks.findAllByOrderBySkillAscPartAscIdAsc() : tasks.findBySkillOrderByPartAscIdAsc(skill);
        return found.stream().map(TaskSummary::of).toList();
    }

    @Cacheable(cacheNames = CacheConfig.TASK_DETAIL, key = "#slug")
    @Transactional(readOnly = true)
    public TaskDetail detail(String slug) {
        PracticeTask t = tasks.findBySlug(slug).orElseThrow(() -> Errors.notFound("Task"));
        return new TaskDetail(TaskSummary.of(t), json(t.getPrompt()));
    }

    /** Scoring can take several seconds (AI), so it runs outside any transaction; only the insert is transactional. */
    public SubmissionView submit(long userId, String slug, SubmitRequest req) {
        PracticeTask task = tasks.findBySlug(slug).orElseThrow(() -> Errors.notFound("Task"));
        String text = req.text().strip();
        int words = FeedbackService.countWords(text);
        if (words < 5) throw Errors.badRequest("Write (or say) a few sentences before submitting.");
        String customPrompt = "custom".equals(task.getKind()) ? blankToNull(req.customPrompt()) : null;
        if ("custom".equals(task.getKind()) && customPrompt == null) throw Errors.badRequest("Type the question or task you answered.");
        boolean useAi = feedback.aiAvailable() && quota.tryUse(userId);
        FeedbackService.Scored scored;
        try {
            scored = feedback.score(task, text, words, customPrompt, useAi);
        } catch (IOException e) {
            if (useAi) quota.refund(userId);
            throw new UncheckedIOException(e);
        }
        if (useAi && !scored.ai()) quota.refund(userId); // AI failed and we fell back: don't charge the allowance
        TaskSubmission saved = tx.execute(s -> submissions.save(new TaskSubmission(userId, task, text, customPrompt, words,
                req.secondsSpent(), scored.band(), scored.ai(), scored.feedbackJson())));
        return view(saved, task);
    }

    @Transactional(readOnly = true)
    public SubmissionView get(long userId, long id) {
        TaskSubmission s = submissions.findByIdAndUserId(id, userId).orElseThrow(() -> Errors.notFound("Submission"));
        return view(s, s.getTask());
    }

    @Transactional(readOnly = true)
    public PageResponse<SubmissionSummary> mine(long userId, int page) {
        return PageResponse.of(submissions.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(Math.max(0, page), 20)),
                SubmissionSummary::of);
    }

    private SubmissionView view(TaskSubmission s, PracticeTask t) {
        return new SubmissionView(s.getId(), TaskSummary.of(t), json(t.getPrompt()), s.getCustomPrompt(), s.getAnswerText(), s.getWordCount(),
                s.getSecondsSpent(), s.getBand(), s.isAiScored(), json(s.getFeedback()), t.getModelAnswer(), s.getCreatedAt());
    }

    public AiQuota.Status quota(long userId) {
        return quota.status(userId);
    }

    public boolean aiAvailable() {
        return feedback.aiAvailable();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private JsonNode json(String raw) {
        try {
            return objectMapper.readTree(raw);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
