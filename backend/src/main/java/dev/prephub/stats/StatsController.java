package dev.prephub.stats;

import dev.prephub.attempt.Attempt;
import dev.prephub.attempt.AttemptAnswerRepository;
import dev.prephub.attempt.AttemptDtos.TypeAccuracy;
import dev.prephub.attempt.AttemptRepository;
import dev.prephub.common.CurrentUser;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/me")
public class StatsController {

    public record TrendPoint(long attemptId, String examTitle, ExamType examType, Skill skill,
                             Instant submittedAt, BigDecimal scaledScore, int correctCount, int totalCount) {
    }

    public record StatsView(int finishedAttempts, List<TrendPoint> trend, List<TypeAccuracy> accuracyByType) {
    }

    private static final int TREND_SIZE = 30;

    private final AttemptRepository attempts;
    private final AttemptAnswerRepository answers;

    public StatsController(AttemptRepository attempts, AttemptAnswerRepository answers) {
        this.attempts = attempts;
        this.answers = answers;
    }

    @GetMapping("/stats")
    @Transactional(readOnly = true)
    public StatsView stats(@AuthenticationPrincipal Jwt jwt) {
        long userId = CurrentUser.id(jwt);
        List<TrendPoint> trend = attempts.findFinishedForStats(userId, Attempt.Status.IN_PROGRESS, PageRequest.of(0, TREND_SIZE))
                .stream()
                .map(a -> new TrendPoint(a.getId(), a.getExam().getTitle(), a.getExam().getExamType(), a.getExam().getSkill(),
                        a.getSubmittedAt(), a.getScaledScore(),
                        a.getCorrectCount() == null ? 0 : a.getCorrectCount(),
                        a.getTotalCount() == null ? 0 : a.getTotalCount()))
                .toList()
                .reversed(); // oldest first, for charts
        List<TypeAccuracy> accuracy = answers.accuracyByType(userId, Attempt.Status.IN_PROGRESS).stream()
                .map(r -> new TypeAccuracy(r.getType(), r.getCorrect(), r.getTotal()))
                .toList();
        return new StatsView(trend.size(), trend, accuracy);
    }
}
