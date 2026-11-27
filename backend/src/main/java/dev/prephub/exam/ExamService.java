package dev.prephub.exam;

import dev.prephub.common.Errors;
import dev.prephub.common.PageResponse;
import dev.prephub.config.CacheConfig;
import dev.prephub.exam.ExamDtos.ExamDetail;
import dev.prephub.exam.ExamDtos.ExamSummary;
import dev.prephub.exam.ExamDtos.SectionInfo;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.ExamEnums.ExamType;
import dev.prephub.exam.ExamEnums.Skill;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class ExamService {

    public static final int PAGE_SIZE = 12;

    private final ExamRepository exams;

    public ExamService(ExamRepository exams) {
        this.exams = exams;
    }

    @Cacheable(cacheNames = CacheConfig.EXAM_LIST, key = "#type + '|' + #skill + '|' + #tag + '|' + #query + '|' + #page")
    @Transactional(readOnly = true)
    public PageResponse<ExamSummary> list(ExamType type, Skill skill, String tag, String query, int page) {
        Specification<Exam> spec = (root, q, cb) -> cb.equal(root.get("status"), ExamStatus.PUBLISHED);
        if (type != null) {
            spec = spec.and((root, q, cb) -> cb.equal(root.get("examType"), type));
        }
        if (skill != null) {
            spec = spec.and((root, q, cb) -> cb.equal(root.get("skill"), skill));
        }
        if (tag != null && !tag.isBlank()) {
            spec = spec.and((root, q, cb) -> cb.isMember(tag.trim(), root.<java.util.Set<String>>get("tags")));
        }
        if (query != null && !query.isBlank()) {
            String pattern = "%" + escapeLike(query.trim().toLowerCase(Locale.ROOT)) + "%";
            spec = spec.and((root, q, cb) -> cb.like(cb.lower(root.<String>get("title")), pattern, '\\'));
        }
        var pageable = PageRequest.of(Math.max(0, page), PAGE_SIZE, Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.of(exams.findAll(spec, pageable), ExamSummary::of);
    }

    @Cacheable(cacheNames = CacheConfig.EXAM_DETAIL, key = "#slug")
    @Transactional(readOnly = true)
    public ExamDetail detail(String slug) {
        Exam exam = exams.findBySlugAndStatus(slug, ExamStatus.PUBLISHED).orElseThrow(() -> Errors.notFound("Exam"));
        var sections = exam.getSections().stream()
                .map(s -> new SectionInfo(s.getId(), s.getPosition(), s.getTitle(),
                        s.getGroups().stream().mapToInt(g -> g.getQuestions().size()).sum()))
                .toList();
        return new ExamDetail(ExamSummary.of(exam), exam.getDescription(), sections);
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
