package dev.prephub.admin;

import dev.prephub.exam.ExamDtos.ExamSummary;
import dev.prephub.exam.ExamEnums.ExamStatus;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Admin-only (see SecurityConfig). Passage/prompt HTML from admins is trusted and rendered as-is. */
@RestController
@RequestMapping("/api/v1/admin/exams")
public class AdminExamController {

    private final AdminExamService service;

    public AdminExamController(AdminExamService service) {
        this.service = service;
    }

    /** Every exam, drafts included, newest first. */
    @GetMapping
    public java.util.List<AdminExamService.AdminExamRow> list() {
        return service.listAll();
    }

    @PostMapping("/import")
    @ResponseStatus(HttpStatus.CREATED)
    public ExamSummary importExam(@Valid @RequestBody ImportExamRequest req) {
        return service.importExam(req);
    }

    @PostMapping("/{id}/publish")
    public ExamSummary publish(@PathVariable long id) {
        return service.setStatus(id, ExamStatus.PUBLISHED);
    }

    @PostMapping("/{id}/unpublish")
    public ExamSummary unpublish(@PathVariable long id) {
        return service.setStatus(id, ExamStatus.DRAFT);
    }
}
