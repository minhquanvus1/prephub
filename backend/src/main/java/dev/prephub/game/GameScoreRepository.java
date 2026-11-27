package dev.prephub.game;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Leaderboards rank each player's best game with a window function. That is a reporting query, so it is a
 * native query returning a lightweight projection: no entities are loaded, nothing enters the persistence context.
 */
public interface GameScoreRepository extends JpaRepository<GameScore, Long> {

    /** Read-only projection of one leaderboard row. */
    interface RankedRow {
        int getRk();
        long getUserId();
        String getDisplayName();
        int getScore();
        int getCorrect();
        int getTotal();
    }

    String RANKED = """
            with best as (
              select distinct on (g.user_id) g.user_id, g.score, g.correct, g.total, g.created_at
              from game_scores g where g.pack = :pack and g.created_at >= :since
              order by g.user_id, g.score desc, g.created_at
            ), ranked as (
              select b.*, rank() over (order by b.score desc, b.created_at) as rk from best b
            )
            select r.rk as "rk", r.user_id as "userId", u.display_name as "displayName",
                   r.score as "score", r.correct as "correct", r.total as "total"
            from ranked r join users u on u.id = r.user_id
            """;

    @Query(value = RANKED + " order by r.rk limit 10", nativeQuery = true)
    List<RankedRow> top10(@Param("pack") String pack, @Param("since") Instant since);

    @Query(value = RANKED + " where r.user_id = :userId", nativeQuery = true)
    Optional<RankedRow> rankOf(@Param("pack") String pack, @Param("since") Instant since, @Param("userId") long userId);

    @Query("select count(distinct g.userId) from GameScore g where g.pack = :pack and g.createdAt >= :since")
    long countPlayers(@Param("pack") String pack, @Param("since") Instant since);
}
