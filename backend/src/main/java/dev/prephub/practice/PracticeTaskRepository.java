package dev.prephub.practice;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PracticeTaskRepository extends JpaRepository<PracticeTask, Long> {

    List<PracticeTask> findAllByOrderBySkillAscPartAscIdAsc();

    List<PracticeTask> findBySkillOrderByPartAscIdAsc(PracticeSkill skill);

    Optional<PracticeTask> findBySlug(String slug);

    boolean existsBySlug(String slug);
}
