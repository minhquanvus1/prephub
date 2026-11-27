package dev.prephub.attempt;

import dev.prephub.exam.QuestionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface AttemptAnswerRepository extends JpaRepository<AttemptAnswer, AttemptAnswer.Key> {

    List<AttemptAnswer> findByAttemptId(long attemptId);

    interface TypeAccuracyRow {
        QuestionType getType();

        long getCorrect();

        long getTotal();
    }

    @Query("""
            select q.type as type,
                   sum(case when aa.correct = true then 1 else 0 end) as correct,
                   count(aa.questionId) as total
            from AttemptAnswer aa, Question q, Attempt a
            where q.id = aa.questionId and a.id = aa.attemptId
              and a.userId = :userId
              and a.status <> :open
            group by q.type
            """)
    List<TypeAccuracyRow> accuracyByType(@Param("userId") long userId, @Param("open") Attempt.Status open);
}
