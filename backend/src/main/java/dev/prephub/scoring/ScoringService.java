package dev.prephub.scoring;

import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Loads conversion tables once per (exam type, skill) and keeps them in memory. They change only by migration. */
@Service
public class ScoringService {

    private final ScoreScaleRepository repository;
    private final Map<String, ScaleTable> tables = new ConcurrentHashMap<>();

    public ScoringService(ScoreScaleRepository repository) {
        this.repository = repository;
    }

    public BigDecimal scale(ExamType type, Skill skill, int correct, int total) {
        ScaleTable table = tables.computeIfAbsent(type + ":" + skill, k -> new ScaleTable(
                repository.findByExamTypeAndSkill(type, skill).stream()
                        .map(s -> new ScaleTable.Row(s.getRawMin(), s.getRawMax(), s.getScaled()))
                        .toList()));
        return table.scale(correct, total);
    }
}
