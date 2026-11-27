package dev.prephub.jobs;

import dev.prephub.auth.User;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Read-only reporting queries for the background jobs. They aggregate across several tables by calendar day
 * in Vietnam time, which is clearest as SQL; results come back as small projections, never as entities.
 */
public interface EngagementQueries extends Repository<User, Long> {

    interface WeeklyRow {
        long getUserId();
        int getTests();
        BigDecimal getBest();
        int getAnswers();
    }

    @Query("select u.id from User u where u.premiumUntil >= :from and u.premiumUntil < :to")
    List<Long> premiumEndingBetween(@Param("from") Instant from, @Param("to") Instant to);

    /** Learners active yesterday (VN time) but not yet today. */
    @Query(value = """
            with activity as (
                select user_id, started_at as at from attempts where started_at > now() - interval '2 days'
                union all select user_id, created_at from task_submissions where created_at > now() - interval '2 days'
                union all select user_id, created_at from game_scores where created_at > now() - interval '2 days'
            ), days as (
                select user_id, (at at time zone 'Asia/Ho_Chi_Minh')::date as d from activity group by 1, 2
            )
            select user_id from days group by user_id
            having bool_or(d = (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1)
               and not bool_or(d = (now() at time zone 'Asia/Ho_Chi_Minh')::date)
            limit 50000""", nativeQuery = true)
    List<Long> streakAtRisk();

    @Query(value = """
            with a as (
                select user_id, count(*) as tests, max(scaled_score) as best from attempts
                where submitted_at > now() - interval '7 days' and status <> 'IN_PROGRESS' and coalesce(correct_count, 0) > 0
                group by user_id
            ), s as (
                select user_id, count(*) as answers from task_submissions where created_at > now() - interval '7 days' group by user_id
            )
            select coalesce(a.user_id, s.user_id) as "userId", coalesce(a.tests, 0) as "tests", a.best as "best",
                   coalesce(s.answers, 0) as "answers"
            from a full join s on s.user_id = a.user_id
            limit 100000""", nativeQuery = true)
    List<WeeklyRow> lastWeek();
}
