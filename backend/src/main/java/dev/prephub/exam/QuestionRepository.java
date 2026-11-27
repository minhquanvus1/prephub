package dev.prephub.exam;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    @Query("select q from Question q where q.group.section.id in :sectionIds order by q.number")
    List<Question> findBySectionIds(@Param("sectionIds") Collection<Long> sectionIds);
}
