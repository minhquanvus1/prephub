package dev.prephub.exam;

import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "exams")
public class Exam {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String slug;
    private String title;
    @Enumerated(EnumType.STRING)
    private ExamType examType;
    @Enumerated(EnumType.STRING)
    private Skill skill;
    private int durationMinutes;
    private String description;
    @Enumerated(EnumType.STRING)
    private ExamStatus status = ExamStatus.DRAFT;
    private int questionCount;
    private int attemptCount;
    /** Maintained by ReviewService with SQL; never written through this entity. */
    @Column(insertable = false, updatable = false)
    private java.math.BigDecimal ratingAvg;
    @Column(insertable = false, updatable = false)
    private Integer ratingCount;
    private Instant createdAt = Instant.now();

    @ElementCollection
    @CollectionTable(name = "exam_tags", joinColumns = @JoinColumn(name = "exam_id"))
    @Column(name = "tag")
    private Set<String> tags = new LinkedHashSet<>();

    @OneToMany(mappedBy = "exam", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<Section> sections = new ArrayList<>();

    protected Exam() {
    }

    public Exam(String slug, String title, ExamType examType, Skill skill, int durationMinutes, String description) {
        this.slug = slug;
        this.title = title;
        this.examType = examType;
        this.skill = skill;
        this.durationMinutes = durationMinutes;
        this.description = description;
    }

    public void addSection(Section section) {
        section.setExam(this);
        sections.add(section);
    }

    public Long getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public ExamType getExamType() { return examType; }
    public Skill getSkill() { return skill; }
    public int getDurationMinutes() { return durationMinutes; }
    public String getDescription() { return description; }
    public ExamStatus getStatus() { return status; }
    public void setStatus(ExamStatus status) { this.status = status; }
    public int getQuestionCount() { return questionCount; }
    public void setQuestionCount(int questionCount) { this.questionCount = questionCount; }
    public int getAttemptCount() { return attemptCount; }
    public double getRatingAvg() { return ratingAvg == null ? 0 : ratingAvg.doubleValue(); }
    public int getRatingCount() { return ratingCount == null ? 0 : ratingCount; }
    public Instant getCreatedAt() { return createdAt; }
    public Set<String> getTags() { return tags; }
    public List<Section> getSections() { return sections; }
}
