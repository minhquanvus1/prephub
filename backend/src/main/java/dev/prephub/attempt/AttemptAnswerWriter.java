package dev.prephub.attempt;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * The autosave hot path, in plain SQL. Autosave is by far the most frequent write
 * (every learner, every ~10 s), so it avoids loading entities:
 * <ol>
 *   <li>one {@code SELECT … FOR SHARE} checks the attempt is the user's and still open. A share lock lets
 *       many saves for the same attempt run together, but waits for a submit (which takes FOR UPDATE),
 *       so no answer can sneak in after grading;</li>
 *   <li>one batched {@code INSERT … ON CONFLICT DO UPDATE} writes all changed answers. The join on
 *       attempt_sections means a question that isn't part of this attempt simply writes no row.</li>
 * </ol>
 * Must run inside the caller's transaction.
 */
@Repository
public class AttemptAnswerWriter {

    public record Row(long questionId, List<String> answer, boolean flagged) {
    }

    private static final String LOCK_OPEN_ATTEMPT = """
            select id from attempts
            where id = ? and user_id = ? and status = 'IN_PROGRESS'
              and (expires_at is null or expires_at > now() - (? * interval '1 second'))
            for share
            """;

    private static final String UPSERT = """
            insert into attempt_answers (attempt_id, question_id, answer, flagged, updated_at)
            select ?, q.id, cast(? as jsonb), ?, now()
            from questions q
            join question_groups g on g.id = q.group_id
            join attempt_sections s on s.section_id = g.section_id and s.attempt_id = ?
            where q.id = ?
            on conflict (attempt_id, question_id)
            do update set answer = excluded.answer, flagged = excluded.flagged, updated_at = excluded.updated_at
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public AttemptAnswerWriter(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    /** True if the attempt belongs to the user and is still open (deadline + grace not passed). */
    public boolean lockOpenAttempt(long userId, long attemptId, int graceSeconds) {
        return !jdbc.queryForList(LOCK_OPEN_ATTEMPT, Long.class, attemptId, userId, graceSeconds).isEmpty();
    }

    /** Returns how many rows were written. Fewer than {@code rows.size()} means some questions were invalid. */
    public int upsert(long attemptId, List<Row> rows) {
        int[][] results = jdbc.batchUpdate(UPSERT, rows, rows.size(), (ps, row) -> {
            ps.setLong(1, attemptId);
            ps.setString(2, toJson(row.answer()));
            ps.setBoolean(3, row.flagged());
            ps.setLong(4, attemptId);
            ps.setLong(5, row.questionId());
        });
        int written = 0;
        for (int[] batch : results) {
            for (int count : batch) written += Math.max(count, 0);
        }
        return written;
    }

    private String toJson(List<String> answer) {
        try {
            return objectMapper.writeValueAsString(answer);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
