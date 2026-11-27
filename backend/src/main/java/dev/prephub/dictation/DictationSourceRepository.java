package dev.prephub.dictation;

import dev.prephub.exam.Section;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/** Read-only view of published sections that can be used for dictation (a script or a passage). */
public interface DictationSourceRepository extends Repository<Section, Long> {

    record Source(long id, String title, String examTitle, String examSlug, String script, String passage) {
    }

    String SELECT = """
            select new dev.prephub.dictation.DictationSourceRepository$Source(s.id, s.title, e.title, e.slug, s.audioScript, s.passageHtml)
            from Section s join s.exam e
            where e.status = dev.prephub.exam.ExamEnums.ExamStatus.PUBLISHED and (s.audioScript is not null or s.passageHtml is not null)
            """;

    @Query(SELECT + " order by e.createdAt desc, s.position")
    List<Source> findAllSources();

    @Query(SELECT + " and s.id = :id")
    Optional<Source> findSource(@Param("id") long id);
}
