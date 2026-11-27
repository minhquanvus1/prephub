package dev.prephub.practice;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

/** A Writing or Speaking task. The prompt is free-form JSON so new task kinds need no schema change. */
@Entity
@Table(name = "practice_tasks")
public class PracticeTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String slug;
    @Enumerated(EnumType.STRING)
    private PracticeSkill skill;
    private String part;
    private String title;
    private String description;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private String prompt;
    private String modelAnswer;
    private int minWords;
    private int durationMinutes;
    @Column(insertable = false, updatable = false)
    private Instant createdAt;

    protected PracticeTask() {
    }

    public PracticeTask(String slug, PracticeSkill skill, String part, String title, String description, String prompt,
                        String modelAnswer, int minWords, int durationMinutes) {
        this.slug = slug;
        this.skill = skill;
        this.part = part;
        this.title = title;
        this.description = description;
        this.prompt = prompt;
        this.modelAnswer = modelAnswer;
        this.minWords = minWords;
        this.durationMinutes = durationMinutes;
    }

    public Long getId() { return id; }
    public String getSlug() { return slug; }
    public PracticeSkill getSkill() { return skill; }
    public String getPart() { return part; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getPrompt() { return prompt; }
    public String getModelAnswer() { return modelAnswer; }
    public int getMinWords() { return minWords; }
    public int getDurationMinutes() { return durationMinutes; }
    public Instant getCreatedAt() { return createdAt; }

    // Small facts read from the prompt JSON for listings (kind, topic category, number of questions).
    @jakarta.persistence.Transient
    private com.fasterxml.jackson.databind.JsonNode parsed;

    private com.fasterxml.jackson.databind.JsonNode parsed() {
        if (parsed == null) {
            try {
                parsed = new com.fasterxml.jackson.databind.ObjectMapper().readTree(prompt);
            } catch (java.io.IOException e) {
                parsed = com.fasterxml.jackson.databind.node.MissingNode.getInstance();
            }
        }
        return parsed;
    }

    public String getKind() { return parsed().path("kind").asText("essay"); }
    public String getCategory() { return parsed().path("category").asText(null); }
    public int getQuestionCount() { return parsed().path("questions").size(); }
}
