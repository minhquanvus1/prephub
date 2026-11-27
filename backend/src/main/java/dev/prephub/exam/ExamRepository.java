package dev.prephub.exam;

import dev.prephub.exam.ExamEnums.ExamStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ExamRepository extends JpaRepository<Exam, Long>, JpaSpecificationExecutor<Exam> {

    Optional<Exam> findBySlug(String slug);

    Optional<Exam> findBySlugAndStatus(String slug, ExamStatus status);

    boolean existsBySlug(String slug);

    interface SitemapEntry {
        String getSlug();

        Instant getCreatedAt();
    }

    @Query("select e.slug as slug, e.createdAt as createdAt from Exam e where e.status = :status order by e.createdAt desc")
    List<SitemapEntry> findSitemapEntries(@Param("status") ExamStatus status);
}
