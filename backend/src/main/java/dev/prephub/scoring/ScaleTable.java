package dev.prephub.scoring;

import java.math.BigDecimal;
import java.util.List;

/**
 * Converts a raw number of correct answers into a scaled score (IELTS band, TOEIC points).
 * Tests shorter than the official length are normalised first: 8/10 on a mini IELTS test is treated as 32/40.
 */
public final class ScaleTable {

    public record Row(int rawMin, int rawMax, BigDecimal scaled) {
    }

    private final List<Row> rows;
    private final int maxRaw;

    public ScaleTable(List<Row> rows) {
        this.rows = List.copyOf(rows);
        this.maxRaw = rows.stream().mapToInt(Row::rawMax).max().orElse(0);
    }

    /** Returns null when there is no table or the test has no questions. */
    public BigDecimal scale(int correct, int total) {
        if (rows.isEmpty() || total <= 0) {
            return null;
        }
        int clamped = Math.max(0, Math.min(correct, total));
        int normalized = total == maxRaw ? clamped : (int) Math.round(clamped * (double) maxRaw / total);
        return rows.stream()
                .filter(r -> normalized >= r.rawMin() && normalized <= r.rawMax())
                .map(Row::scaled)
                .findFirst()
                .orElse(null);
    }

    public int maxRaw() {
        return maxRaw;
    }
}
