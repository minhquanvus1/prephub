package dev.prephub.attempt;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.io.Serializable;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Entity
@Table(name = "attempt_answers")
@IdClass(AttemptAnswer.Key.class)
public class AttemptAnswer {

    public static class Key implements Serializable {
        private Long attemptId;
        private Long questionId;

        public Key() {
        }

        public Key(Long attemptId, Long questionId) {
            this.attemptId = attemptId;
            this.questionId = questionId;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(attemptId, k.attemptId) && Objects.equals(questionId, k.questionId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(attemptId, questionId);
        }
    }

    @Id
    private Long attemptId;
    @Id
    private Long questionId;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> answer = new ArrayList<>();
    private boolean flagged;
    @Column(name = "is_correct")
    private Boolean correct;
    private Instant updatedAt = Instant.now();

    protected AttemptAnswer() {
    }

    public AttemptAnswer(long attemptId, long questionId) {
        this.attemptId = attemptId;
        this.questionId = questionId;
    }

    public void update(List<String> newAnswer, boolean newFlagged) {
        this.answer = newAnswer == null ? new ArrayList<>() : new ArrayList<>(newAnswer);
        this.flagged = newFlagged;
        this.updatedAt = Instant.now();
    }

    public Long getAttemptId() { return attemptId; }
    public Long getQuestionId() { return questionId; }
    public List<String> getAnswer() { return answer; }
    public boolean isFlagged() { return flagged; }
    public Boolean getCorrect() { return correct; }
    public void setCorrect(Boolean correct) { this.correct = correct; }
}
