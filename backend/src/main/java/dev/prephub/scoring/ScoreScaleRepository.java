package dev.prephub.scoring;

import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ScoreScaleRepository extends JpaRepository<ScoreScale, Long> {
    List<ScoreScale> findByExamTypeAndSkill(ExamType examType, Skill skill);
}
