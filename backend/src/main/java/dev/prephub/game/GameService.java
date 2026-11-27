package dev.prephub.game;

import dev.prephub.config.CacheConfig;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Leaderboards. The top 10 is the same for everyone, so it is cached for a few seconds: during a peak, thousands
 * of players finishing a game hit Redis, not Postgres. The player's own rank is always live.
 */
@Service
public class GameService {

    public enum Period {
        ALL, WEEK;

        Instant since() {
            return this == WEEK ? Instant.now().minus(7, ChronoUnit.DAYS) : Instant.EPOCH;
        }

        public static Period of(String s) {
            return "week".equalsIgnoreCase(s) ? WEEK : ALL;
        }
    }

    public record Row(int rank, long userId, String name, int score, int correct, int total) {
        static Row of(GameScoreRepository.RankedRow r) {
            return new Row(r.getRk(), r.getUserId(), dev.prephub.common.DisplayNames.shortName(r.getDisplayName()), r.getScore(), r.getCorrect(), r.getTotal());
        }
    }

    public record TopBoard(List<Row> top, long players) {
    }

    private final GameScoreRepository scores;

    public GameService(GameScoreRepository scores) {
        this.scores = scores;
    }

    @Cacheable(cacheNames = CacheConfig.LEADERBOARD, key = "#pack + '|' + #period.name()")
    @Transactional(readOnly = true)
    public TopBoard top(String pack, Period period) {
        Instant since = period.since();
        return new TopBoard(scores.top10(pack, since).stream().map(Row::of).toList(), scores.countPlayers(pack, since));
    }

    @Transactional(readOnly = true)
    public Row mine(String pack, Period period, long userId) {
        return scores.rankOf(pack, period.since(), userId).map(Row::of).orElse(null);
    }

    @CacheEvict(cacheNames = CacheConfig.LEADERBOARD, allEntries = true)
    @Transactional
    public void save(long userId, String pack, int score, int correct, int total) {
        scores.save(new GameScore(userId, pack, score, correct, total));
    }

}
