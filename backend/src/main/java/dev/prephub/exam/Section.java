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

@Entity
@Table(name = "sections")
public class Section {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "exam_id")
    private Exam exam;
    private int position;
    private String title;
    private String instructions;
    private String passageHtml;
    private String audioKey;
    private String audioScript;

    @OneToMany(mappedBy = "section", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<QuestionGroup> groups = new ArrayList<>();

    protected Section() {
    }

    public Section(int position, String title, String instructions, String passageHtml, String audioKey, String audioScript) {
        this.position = position;
        this.title = title;
        this.instructions = instructions;
        this.passageHtml = passageHtml;
        this.audioKey = audioKey;
        this.audioScript = audioScript;
    }

    public void addGroup(QuestionGroup group) {
        group.setSection(this);
        groups.add(group);
    }

    public Long getId() { return id; }
    public Exam getExam() { return exam; }
    void setExam(Exam exam) { this.exam = exam; }
    public int getPosition() { return position; }
    public String getTitle() { return title; }
    public String getInstructions() { return instructions; }
    public String getPassageHtml() { return passageHtml; }
    public String getAudioKey() { return audioKey; }
    public String getAudioScript() { return audioScript; }
    public List<QuestionGroup> getGroups() { return groups; }
}
