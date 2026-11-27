package dev.prephub.insights;

import dev.prephub.attempt.Attempt;
import dev.prephub.exam.Exam;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.QuestionType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** Read-only queries used to build a learner's insights and recommendations. */
public interface InsightsQueries extends Repository<Attempt, Long> {

    @Query("""
            select a from Attempt a join fetch a.exam
            where a.userId = :userId and a.status = :status
            order by a.startedAt desc
            """)
    List<Attempt> findByUserAndStatus(@Param("userId") long userId, @Param("status") Attempt.Status status, Pageable pageable);

    @Query("select distinct a.exam.id from Attempt a where a.userId = :userId")
    List<Long> examIdsTried(@Param("userId") long userId);

    @Query("select e from Exam e where e.status = :status order by e.createdAt desc")
    List<Exam> publishedExams(@Param("status") ExamStatus status, Pageable pageable);

    interface ExamTypeCount {
        Long getExamId();

        QuestionType getType();

        Long getCount();
    }

    @Query("""
            select e.id as examId, q.type as type, count(q.id) as count
            from Exam e join e.sections s join s.groups g join g.questions q
            where e.status = :status
            group by e.id, q.type
            """)
    List<ExamTypeCount> questionTypesPerExam(@Param("status") ExamStatus status);
}
