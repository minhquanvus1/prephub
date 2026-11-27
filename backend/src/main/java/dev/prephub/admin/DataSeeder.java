package dev.prephub.admin;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.auth.User;
import dev.prephub.auth.UserRepository;
import dev.prephub.config.AppProperties;
import dev.prephub.exam.ExamEnums.ExamStatus;
import dev.prephub.exam.ExamRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;

/** Creates the admin account and loads sample exams on an empty database (app.seed.enabled). */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final AppProperties props;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final ExamRepository exams;
    private final AdminExamService adminExams;
    private final ObjectMapper objectMapper;
    private final dev.prephub.practice.PracticeSeeder practiceSeeder;

    public DataSeeder(AppProperties props, UserRepository users, PasswordEncoder passwordEncoder,
                      ExamRepository exams, AdminExamService adminExams, ObjectMapper objectMapper,
                      dev.prephub.practice.PracticeSeeder practiceSeeder) {
        this.props = props;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.exams = exams;
        this.adminExams = adminExams;
        this.objectMapper = objectMapper;
        this.practiceSeeder = practiceSeeder;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        if (!props.seed().enabled()) return;
        try {
            seed();
        } catch (DataIntegrityViolationException | ResponseStatusException e) {
            // Several replicas starting at once can race on an empty DB; another pod already seeded.
            log.info("Seeding skipped: {}", e.getMessage());
        }
    }

    private void seed() throws IOException {

        String adminEmail = props.seed().adminEmail().toLowerCase();
        if (!users.existsByEmailIgnoreCase(adminEmail)) {
            users.save(new User(adminEmail, passwordEncoder.encode(props.seed().adminPassword()), "Admin", User.Role.ADMIN));
            log.info("Created admin user {}", adminEmail);
        }

        // Each sample is loaded once, by slug, so new samples also appear on an existing database.
        Resource[] files = new PathMatchingResourcePatternResolver().getResources("classpath:seed/*.json");
        for (Resource file : files) {
            try (InputStream in = file.getInputStream()) {
                ImportExamRequest req = objectMapper.readValue(in, ImportExamRequest.class);
                if (exams.existsBySlug(req.slug())) continue;
                var summary = adminExams.importExam(req);
                adminExams.setStatus(summary.id(), ExamStatus.PUBLISHED);
                log.info("Seeded exam {}", summary.slug());
            }
        }
        practiceSeeder.seed();
    }
}
