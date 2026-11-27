package dev.prephub.scoring;

import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

@Entity
@Table(name = "score_scales")
public class ScoreScale {

    @Id
    private Long id;
    @Enumerated(EnumType.STRING)
    private ExamType examType;
    @Enumerated(EnumType.STRING)
    private Skill skill;
    private int rawMin;
    private int rawMax;
    private BigDecimal scaled;

    protected ScoreScale() {
    }

    public ExamType getExamType() { return examType; }
    public Skill getSkill() { return skill; }
    public int getRawMin() { return rawMin; }
    public int getRawMax() { return rawMax; }
    public BigDecimal getScaled() { return scaled; }
}
