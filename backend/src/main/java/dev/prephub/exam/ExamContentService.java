package dev.prephub.exam;

import dev.prephub.common.Errors;
import dev.prephub.config.AppProperties;
import dev.prephub.config.CacheConfig;
import dev.prephub.exam.ExamDtos.ExamContent;
import dev.prephub.exam.ExamDtos.GroupContent;
import dev.prephub.exam.ExamDtos.QuestionContent;
import dev.prephub.exam.ExamDtos.SectionContent;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Builds the read-only exam content (passages + questions, no answers). Cached because it is read on every attempt. */
@Service
public class ExamContentService {

    private final ExamRepository exams;
    private final AppProperties props;

    public ExamContentService(ExamRepository exams, AppProperties props) {
        this.exams = exams;
        this.props = props;
    }

    @Cacheable(cacheNames = CacheConfig.EXAM_CONTENT, key = "#examId")
    @Transactional(readOnly = true)
    public ExamContent load(long examId) {
        Exam exam = exams.findById(examId).orElseThrow(() -> Errors.notFound("Exam"));
        List<SectionContent> sections = exam.getSections().stream()
                .map(s -> new SectionContent(s.getId(), s.getPosition(), s.getTitle(), s.getInstructions(),
                        s.getPassageHtml(), props.mediaUrl(s.getAudioKey()), s.getAudioScript(),
                        s.getGroups().stream()
                                .map(g -> new GroupContent(g.getId(), g.getPosition(), g.getInstructions(), g.getSharedContentHtml(),
                                        g.getQuestions().stream()
                                                .map(q -> new QuestionContent(q.getId(), q.getNumber(), q.getType(),
                                                        q.getPromptHtml(), List.copyOf(q.getOptions())))
                                                .toList()))
                                .toList()))
                .toList();
        return new ExamContent(exam.getId(), sections);
    }

    @CacheEvict(cacheNames = CacheConfig.EXAM_CONTENT, key = "#examId")
    public void evict(long examId) {
        // annotation does the work
    }
}
