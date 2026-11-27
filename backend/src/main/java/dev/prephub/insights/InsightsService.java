package dev.prephub.insights;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.ai.AiClient;
import dev.prephub.attempt.Attempt;
import dev.prephub.attempt.AttemptAnswerRepository;
import dev.prephub.attempt.AttemptRepository;
import dev.prephub.exam.Exam;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.QuestionType;
import dev.prephub.insights.BandPredictor.Point;
import dev.prephub.insights.BandPredictor.Prediction;
import dev.prephub.practice.PracticeSkill;
import dev.prephub.practice.PracticeTask;
import dev.prephub.practice.PracticeTaskRepository;
import dev.prephub.practice.TaskSubmission;
import dev.prephub.practice.TaskSubmissionRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

/**
 * Personal insights: predicted bands per skill (see {@link BandPredictor}), weak question types and criteria,
 * a study streak, and ranked "what to do next" recommendations. Optionally an AI coach note.
 *
 * <p>Recommendation score for a test or task = how much the learner needs that skill
 * + how well it trains their weakest question types + whether it's new to them + a little popularity.
 * Every recommendation carries the reason it was picked, shown to the learner.
 */
@Service
public class InsightsService {

    public static final int WEEKS_AHEAD = 4;

    public record SkillPrediction(String skill, Double current, Double projected, double trendPerWeek, int samples, String confidence) {
    }

    public record WeakType(QuestionType type, String label, int accuracy, long total) {
    }

    public record WeakCriterion(String name, double averageBand, int samples) {
    }

    public record Recommendation(String kind, String title, String reason, String link, String skill, String cta) {
    }

    public record InsightsView(List<SkillPrediction> skills, Double overallCurrent, Double overallProjected, int weeksAhead,
                               List<WeakType> weakTypes, List<WeakCriterion> weakCriteria, List<Recommendation> recommendations,
                               String coachNote, boolean aiCoach, int activeDaysLast7, int streakDays) {
    }

    private static final List<String> SKILLS = List.of("LISTENING", "READING", "WRITING", "SPEAKING");
    private static final Map<QuestionType, String> TYPE_LABEL = Map.of(
            QuestionType.SINGLE_CHOICE, "multiple-choice / True-False-Not Given",
            QuestionType.MULTI_CHOICE, "choose-more-than-one",
            QuestionType.FILL_BLANK, "fill-in-the-blank (completion)");

    private final InsightsQueries queries;
    private final AttemptRepository attempts;
    private final AttemptAnswerRepository answers;
    private final TaskSubmissionRepository submissions;
    private final PracticeTaskRepository tasks;
    private final ObjectMapper objectMapper;
    private final AiClient ai;
    private final StringRedisTemplate redis;

    /**
     * The catalogue (published tests, their question types, tasks) is identical for every learner, so it is loaded
     * once a minute into an immutable snapshot instead of on every request. Swapping a volatile reference keeps it
     * thread-safe without locks; at worst two threads rebuild it at the same moment.
     */
    private record Catalogue(List<Exam> exams, Map<Long, Map<QuestionType, Long>> typeCounts, List<PracticeTask> tasks, long loadedAt) {
    }

    private volatile Catalogue catalogue;

    public InsightsService(InsightsQueries queries, AttemptRepository attempts, AttemptAnswerRepository answers,
                           TaskSubmissionRepository submissions, PracticeTaskRepository tasks, ObjectMapper objectMapper,
                           AiClient ai, StringRedisTemplate redis) {
        this.queries = queries;
        this.attempts = attempts;
        this.answers = answers;
        this.submissions = submissions;
        this.tasks = tasks;
        this.objectMapper = objectMapper;
        this.ai = ai;
        this.redis = redis;
    }

    @Transactional(readOnly = true)
    public InsightsView forUser(long userId) {
        List<Attempt> finished = attempts.findFinishedForStats(userId, Attempt.Status.IN_PROGRESS, PageRequest.of(0, 60));
        List<TaskSubmission> subs = submissions.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 60)).getContent();

        // ---- predictions per skill
        Map<String, List<Point>> points = new LinkedHashMap<>();
        SKILLS.forEach(s -> points.put(s, new ArrayList<>()));
        for (Attempt a : finished) {
            // A test that timed out with nothing answered says nothing about the learner's level.
            boolean abandoned = a.getStatus() == Attempt.Status.EXPIRED && (a.getCorrectCount() == null || a.getCorrectCount() == 0);
            if (!abandoned && a.getExam().getExamType() == ExamType.IELTS && a.getScaledScore() != null && a.getSubmittedAt() != null) {
                points.get(a.getExam().getSkill().name()).add(new Point(a.getSubmittedAt(), a.getScaledScore().doubleValue()));
            }
        }
        for (TaskSubmission s : subs) {
            if (s.getBand() != null) points.get(s.getTask().getSkill().name()).add(new Point(s.getCreatedAt(), s.getBand().doubleValue()));
        }
        List<SkillPrediction> skills = new ArrayList<>();
        Map<String, Prediction> bySkill = new HashMap<>();
        for (var e : points.entrySet()) {
            Prediction p = BandPredictor.predict(e.getValue(), WEEKS_AHEAD);
            if (p != null) bySkill.put(e.getKey(), p);
            skills.add(p == null ? new SkillPrediction(e.getKey(), null, null, 0, 0, "none")
                    : new SkillPrediction(e.getKey(), p.current(), p.projected(), p.trendPerWeek(), p.samples(), p.confidence()));
        }
        Double overallNow = bySkill.size() >= 2 ? BandPredictor.overall(bySkill.values().stream().map(Prediction::current).toList()) : null;
        Double overallLater = bySkill.size() >= 2 ? BandPredictor.overall(bySkill.values().stream().map(Prediction::projected).toList()) : null;

        // ---- weak question types (at least 5 answers to judge)
        List<WeakType> weakTypes = answers.accuracyByType(userId, Attempt.Status.IN_PROGRESS).stream()
                .filter(r -> r.getTotal() >= 5)
                .map(r -> new WeakType(r.getType(), TYPE_LABEL.getOrDefault(r.getType(), r.getType().name()),
                        (int) Math.round(100.0 * r.getCorrect() / r.getTotal()), r.getTotal()))
                .sorted(Comparator.comparingInt(WeakType::accuracy))
                .toList();

        // ---- weak Writing/Speaking criteria (from the last 10 feedbacks)
        Map<String, double[]> crit = new LinkedHashMap<>(); // name -> [sum, count]
        subs.stream().limit(10).forEach(s -> {
            try {
                for (JsonNode c : objectMapper.readTree(s.getFeedback()).path("criteria")) {
                    if (!c.path("band").isNumber()) continue;
                    double[] acc = crit.computeIfAbsent(c.path("name").asText(), k -> new double[2]);
                    acc[0] += c.path("band").asDouble();
                    acc[1]++;
                }
            } catch (IOException ignored) {
                // skip unreadable feedback
            }
        });
        List<WeakCriterion> weakCriteria = crit.entrySet().stream()
                .map(e -> new WeakCriterion(e.getKey(), Math.round(e.getValue()[0] / e.getValue()[1] * 2) / 2.0, (int) e.getValue()[1]))
                .sorted(Comparator.comparingDouble(WeakCriterion::averageBand))
                .toList();

        // ---- activity
        Set<LocalDate> days = new TreeSet<>();
        finished.forEach(a -> Optional.ofNullable(a.getSubmittedAt()).ifPresent(t -> days.add(day(t))));
        subs.forEach(s -> days.add(day(s.getCreatedAt())));
        LocalDate today = day(Instant.now());
        int active7 = (int) days.stream().filter(d -> !d.isBefore(today.minusDays(6))).count();
        int streak = 0;
        LocalDate d = days.contains(today) ? today : today.minusDays(1);
        while (days.contains(d)) {
            streak++;
            d = d.minusDays(1);
        }

        List<Recommendation> recs = recommend(userId, bySkill, weakTypes, weakCriteria, finished, subs);
        String coach = coachNote(userId, skills, overallNow, weakTypes, weakCriteria, streak);
        return new InsightsView(skills, overallNow, overallLater, WEEKS_AHEAD, weakTypes, weakCriteria, recs,
                coach, ai.enabled() && coach != null && !coach.startsWith("•"), active7, streak);
    }

    // ------------------------------------------------------------------ recommendations

    private List<Recommendation> recommend(long userId, Map<String, Prediction> bySkill, List<WeakType> weakTypes,
                                           List<WeakCriterion> weakCriteria, List<Attempt> finished, List<TaskSubmission> subs) {
        List<Recommendation> out = new ArrayList<>();

        // 1) Unfinished tests come first.
        for (Attempt a : queries.findByUserAndStatus(userId, Attempt.Status.IN_PROGRESS, PageRequest.of(0, 2))) {
            if (a.getExpiresAt() != null && a.getExpiresAt().isBefore(Instant.now())) continue;
            out.add(new Recommendation("RESUME", a.getExam().getTitle(), "You started this test and haven't finished it. Your answers are saved.",
                    "/attempts/" + a.getId(), a.getExam().getSkill().name(), "Continue"));
        }

        // How much each skill needs work: untried skills first, then the lowest predicted bands, plus a falling trend.
        Map<String, Double> need = new HashMap<>();
        for (String s : SKILLS) {
            Prediction p = bySkill.get(s);
            need.put(s, p == null ? 2.0 : Math.max(0, Math.min(1.5, (7.5 - p.current()) / 3)) + (p.trendPerWeek() < 0 ? 0.3 : 0));
        }
        String favouriteType = finished.stream().collect(Collectors.groupingBy(a -> a.getExam().getExamType(), Collectors.counting()))
                .entrySet().stream().max(Map.Entry.comparingByValue()).map(e -> e.getKey().name()).orElse("IELTS");
        Set<Long> tried = new HashSet<>(queries.examIdsTried(userId));
        Catalogue cat = catalogue();
        Map<Long, Map<QuestionType, Long>> typeCounts = cat.typeCounts();
        List<WeakType> weak = weakTypes.stream().filter(w -> w.accuracy() < 70).toList();

        record Scored(double score, Recommendation rec) {
        }
        List<Scored> candidates = new ArrayList<>();
        for (Exam e : cat.exams()) {
            String skill = e.getSkill().name();
            double score = need.get(skill);
            String reason;
            Prediction p = bySkill.get(skill);
            if (p == null && e.getExamType() == ExamType.IELTS) reason = "You haven't tried " + nice(skill) + " yet — this gives you a first band.";
            else if (p != null) reason = nice(skill) + " is at about band " + p.current() + (p.trendPerWeek() < 0 ? " and slipping lately." : ".");
            else reason = "Practise " + nice(skill) + ".";
            Map<QuestionType, Long> counts = typeCounts.getOrDefault(e.getId(), Map.of());
            for (WeakType w : weak) {
                long n = counts.getOrDefault(w.type(), 0L);
                if (n == 0 || e.getQuestionCount() == 0) continue;
                double share = (double) n / e.getQuestionCount();
                score += share * (1 - w.accuracy() / 100.0) * 1.5;
                if (share >= 0.4) reason = "Lots of " + w.label() + " questions — your accuracy there is " + w.accuracy() + "%.";
            }
            boolean isNew = !tried.contains(e.getId());
            score += isNew ? 1 : -1.5;
            if (e.getExamType().name().equals(favouriteType)) score += 0.3;
            score += Math.log1p(e.getAttemptCount()) * 0.05;
            if (!isNew) reason = "Retake to check your progress. " + reason;
            candidates.add(new Scored(score, new Recommendation("EXAM", e.getTitle(), reason, "/tests/" + e.getSlug(), skill,
                    isNew ? "Start" : "Retake")));
        }

        Map<String, List<TaskSubmission>> subsByTask = subs.stream().collect(Collectors.groupingBy(s -> s.getTask().getSlug()));
        String weakestCriterion = weakCriteria.isEmpty() ? null : weakCriteria.getFirst().name();
        for (PracticeTask t : cat.tasks()) {
            String skill = t.getSkill().name();
            double score = need.get(skill);
            List<TaskSubmission> mine = subsByTask.getOrDefault(t.getSlug(), List.of());
            String reason;
            if (mine.isEmpty()) {
                score += 1;
                reason = bySkill.containsKey(skill)
                        ? "A new " + t.getPart() + " task" + (weakestCriterion != null && t.getSkill() == PracticeSkill.WRITING
                        ? " — focus on " + weakestCriterion + ", your lowest criterion." : ".")
                        : "You haven't tried " + nice(skill) + " yet — get your first band.";
            } else {
                TaskSubmission last = mine.getFirst();
                boolean lowish = last.getBand() != null && last.getBand().doubleValue() < 6.5;
                score += lowish ? 0.2 : -1.2;
                reason = "Your last try scored " + (last.getBand() == null ? "—" : last.getBand()) + ". Rewrite it using the feedback.";
            }
            candidates.add(new Scored(score, new Recommendation("TASK", t.getTitle(), reason, "/practice/" + t.getSlug(), skill,
                    mine.isEmpty() ? "Start" : "Try again")));
        }

        // Best first, but at most 2 per skill so the list stays varied.
        Map<String, Integer> perSkill = new HashMap<>();
        candidates.stream().sorted(Comparator.comparingDouble(Scored::score).reversed()).forEach(c -> {
            if (out.size() >= 7) return;
            int n = perSkill.merge(c.rec().skill(), 1, Integer::sum);
            if (n <= 2) out.add(c.rec());
        });
        return out;
    }

    private Catalogue catalogue() {
        Catalogue c = catalogue;
        if (c != null && System.currentTimeMillis() - c.loadedAt() < 60_000) return c;
        Map<Long, Map<QuestionType, Long>> counts = new HashMap<>();
        for (var row : queries.questionTypesPerExam(ExamStatus.PUBLISHED)) {
            counts.computeIfAbsent(row.getExamId(), k -> new EnumMap<>(QuestionType.class)).put(row.getType(), row.getCount());
        }
        c = new Catalogue(List.copyOf(queries.publishedExams(ExamStatus.PUBLISHED, PageRequest.of(0, 300))), Map.copyOf(counts),
                List.copyOf(tasks.findAllByOrderBySkillAscPartAscIdAsc()), System.currentTimeMillis());
        catalogue = c;
        return c;
    }

    // ------------------------------------------------------------------ coach note

    private String coachNote(long userId, List<SkillPrediction> skills, Double overall, List<WeakType> weakTypes,
                             List<WeakCriterion> weakCriteria, int streak) {
        String profile = skills.stream().map(s -> s.skill() + "=" + (s.current() == null ? "untried" : s.current() + " (trend " + s.trendPerWeek() + "/wk, n=" + s.samples() + ")"))
                .collect(Collectors.joining("; "))
                + " | overall=" + overall
                + " | weak types=" + weakTypes.stream().limit(2).map(w -> w.label() + " " + w.accuracy() + "%").collect(Collectors.joining(", "))
                + " | weak criteria=" + weakCriteria.stream().limit(2).map(c -> c.name() + " " + c.averageBand()).collect(Collectors.joining(", "))
                + " | streak=" + streak;
        if (ai.enabled() && skills.stream().anyMatch(s -> s.samples() > 0)) {
            String key = "coach:" + userId + ":" + Integer.toHexString(profile.hashCode());
            try {
                String cached = redis.opsForValue().get(key);
                if (cached != null) return cached;
            } catch (RuntimeException ignored) {
                // Redis down: just call the AI
            }
            Optional<String> note = ai.complete("""
                            You are a warm, practical IELTS coach. From the learner's data, write 2–3 short sentences (max 60 words):
                            what is going well, the single most useful thing to practise this week, and one concrete tip.
                            Use the numbers. No greetings, no lists, no markdown. Scores are practice estimates.""",
                    List.of(new AiClient.Message("user", profile)), 200).map(String::strip);
            if (note.isPresent()) {
                try {
                    redis.opsForValue().set(key, note.get(), Duration.ofHours(12));
                } catch (RuntimeException ignored) {
                    // not cached this time
                }
                return note.get();
            }
        }
        return ruleNote(skills, weakTypes, weakCriteria, streak);
    }

    private static String ruleNote(List<SkillPrediction> skills, List<WeakType> weakTypes, List<WeakCriterion> weakCriteria, int streak) {
        List<String> lines = new ArrayList<>();
        skills.stream().filter(s -> s.current() != null).max(Comparator.comparingDouble(SkillPrediction::current))
                .ifPresent(s -> lines.add("Your strongest skill is " + nice(s.skill()) + " (about band " + s.current() + ")."));
        skills.stream().filter(s -> s.current() == null).findFirst()
                .ifPresent(s -> lines.add("Try " + nice(s.skill()) + " next so your overall estimate covers all four skills."));
        if (!weakTypes.isEmpty() && weakTypes.getFirst().accuracy() < 70) {
            WeakType w = weakTypes.getFirst();
            lines.add("Focus on " + w.label() + " questions (" + w.accuracy() + "% correct): read the question first, then find the exact words in the text.");
        }
        if (!weakCriteria.isEmpty()) {
            lines.add("In Writing/Speaking, work on " + weakCriteria.getFirst().name() + " (average " + weakCriteria.getFirst().averageBand() + ").");
        }
        if (streak >= 2) lines.add("You're on a " + streak + "-day streak — keep it going!");
        if (lines.isEmpty()) lines.add("Take your first test to get a personal band estimate and study plan.");
        return "• " + String.join("\n• ", lines);
    }

    private static String nice(String skill) {
        return skill.charAt(0) + skill.substring(1).toLowerCase(Locale.ROOT);
    }

    private static LocalDate day(Instant t) {
        return t.atZone(ZoneOffset.ofHours(7)).toLocalDate(); // learners are mostly in Vietnam (UTC+7)
    }
}
