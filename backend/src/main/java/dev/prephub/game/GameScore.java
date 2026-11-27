package dev.prephub.game;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/** One finished quiz game. Immutable once written. */
@Entity
@Table(name = "game_scores")
public class GameScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long userId;
    private String pack;
    private int score;
    private int correct;
    private int total;
    private Instant createdAt = Instant.now();

    protected GameScore() {
    }

    public GameScore(long userId, String pack, int score, int correct, int total) {
        this.userId = userId;
        this.pack = pack;
        this.score = score;
        this.correct = correct;
        this.total = total;
    }

    public Long getId() { return id; }
    public long getUserId() { return userId; }
    public String getPack() { return pack; }
    public int getScore() { return score; }
    public int getCorrect() { return correct; }
    public int getTotal() { return total; }
    public Instant getCreatedAt() { return createdAt; }
}
