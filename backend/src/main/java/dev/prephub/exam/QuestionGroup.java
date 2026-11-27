package dev.prephub.exam;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

/** A block of questions sharing instructions, e.g. "Questions 1-5: Do the statements agree with the passage?" */
@Entity
@Table(name = "question_groups")
public class QuestionGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "section_id")
    private Section section;
    private int position;
    private String instructions;
    private String sharedContentHtml;

    @OneToMany(mappedBy = "group", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("number")
    private List<Question> questions = new ArrayList<>();

    protected QuestionGroup() {
    }

    public QuestionGroup(int position, String instructions, String sharedContentHtml) {
        this.position = position;
        this.instructions = instructions;
        this.sharedContentHtml = sharedContentHtml;
    }

    public void addQuestion(Question question) {
        question.setGroup(this);
        questions.add(question);
    }

    public Long getId() { return id; }
    public Section getSection() { return section; }
    void setSection(Section section) { this.section = section; }
    public int getPosition() { return position; }
    public String getInstructions() { return instructions; }
    public String getSharedContentHtml() { return sharedContentHtml; }
    public List<Question> getQuestions() { return questions; }
}
