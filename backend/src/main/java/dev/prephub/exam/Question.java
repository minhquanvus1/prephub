package dev.prephub.exam;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "questions")
public class Question {

    public record OptionItem(String key, String text) {
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private QuestionGroup group;
    private int number;
    @Enumerated(EnumType.STRING)
    private QuestionType type;
    private String promptHtml;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<OptionItem> options = new ArrayList<>();

    /** Always a list: ["B"], ["A","C"], or accepted fill-in answers. NEVER sent to clients before submission. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> correctAnswer = new ArrayList<>();

    private String explanationHtml;

    protected Question() {
    }

    public Question(int number, QuestionType type, String promptHtml, List<OptionItem> options,
                    List<String> correctAnswer, String explanationHtml) {
        this.number = number;
        this.type = type;
        this.promptHtml = promptHtml;
        this.options = options == null ? new ArrayList<>() : new ArrayList<>(options);
        this.correctAnswer = new ArrayList<>(correctAnswer);
        this.explanationHtml = explanationHtml;
    }

    public Long getId() { return id; }
    public QuestionGroup getGroup() { return group; }
    void setGroup(QuestionGroup group) { this.group = group; }
    public int getNumber() { return number; }
    public QuestionType getType() { return type; }
    public String getPromptHtml() { return promptHtml; }
    public List<OptionItem> getOptions() { return options; }
    public List<String> getCorrectAnswer() { return correctAnswer; }
    public String getExplanationHtml() { return explanationHtml; }
}
