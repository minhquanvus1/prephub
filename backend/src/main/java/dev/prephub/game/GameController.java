package dev.prephub.game;

import dev.prephub.common.CurrentUser;
import dev.prephub.common.Errors;
import dev.prephub.ratelimit.RateLimiter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Leaderboards for the vocabulary/grammar quiz games. The questions live in the frontend; the server only keeps
 * scores. Scores are capped by the game rules (max 1,500 points per question) so obviously faked ones are rejected.
 */
@RestController
@RequestMapping("/api/v1/games")
public class GameController {

    public record ScoreRequest(@Min(0) @Max(100_000) int score, @Min(0) @Max(100) int correct, @Min(1) @Max(100) int total) {
    }

    public record LeaderRow(int rank, String name, int score, int correct, int total, boolean me) {
    }

    public record Leaderboard(List<LeaderRow> top, LeaderRow mine, long players) {
    }

    private static final Pattern PACK = Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");
    private static final int MAX_POINTS_PER_QUESTION = 1500;

    private final GameService games;
    private final RateLimiter limiter;

    public GameController(GameService games, RateLimiter limiter) {
        this.games = games;
        this.limiter = limiter;
    }

    @PostMapping("/{pack}/scores")
    public Leaderboard submit(@PathVariable String pack, @Valid @RequestBody ScoreRequest req, @AuthenticationPrincipal Jwt jwt) {
        check(pack);
        if (req.correct() > req.total() || req.score() > req.correct() * MAX_POINTS_PER_QUESTION) {
            throw Errors.badRequest("That score isn't possible.");
        }
        long userId = CurrentUser.id(jwt);
        if (!limiter.tryAcquire("game:" + userId, 20)) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Slow down a little!");
        games.save(userId, pack, req.score(), req.correct(), req.total());
        return board(pack, userId, GameService.Period.ALL);
    }

    @GetMapping("/{pack}/leaderboard")
    public Leaderboard leaderboard(@PathVariable String pack, @RequestParam(defaultValue = "all") String period, @AuthenticationPrincipal Jwt jwt) {
        check(pack);
        return board(pack, jwt == null ? null : CurrentUser.id(jwt), GameService.Period.of(period));
    }

    private Leaderboard board(String pack, Long userId, GameService.Period period) {
        GameService.TopBoard top = games.top(pack, period);
        List<LeaderRow> rows = top.top().stream()
                .map(r -> new LeaderRow(r.rank(), r.name(), r.score(), r.correct(), r.total(), userId != null && r.userId() == userId))
                .toList();
        GameService.Row me = userId == null ? null : games.mine(pack, period, userId);
        LeaderRow mine = me == null ? null : new LeaderRow(me.rank(), me.name(), me.score(), me.correct(), me.total(), true);
        return new Leaderboard(rows, mine, top.players());
    }

    private static void check(String pack) {
        if (pack.length() > 80 || !PACK.matcher(pack).matches()) throw Errors.badRequest("Unknown game.");
    }
}
