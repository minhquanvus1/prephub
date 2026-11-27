package dev.prephub.insights;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

/**
 * Predicts a learner's band for one skill from their past scores.
 *
 * <ul>
 *   <li><b>Current level</b>: recency-weighted mean — the newest result counts most (weights 1, 0.7, 0.49, …),
 *       so one bad day doesn't dominate.</li>
 *   <li><b>Trend</b>: weighted least-squares line through (week, band); slope = bands gained per week,
 *       shrunk towards 0 when there are few results (× n/(n+3)) and capped at ±0.25, because real IELTS progress is
 *       slow; a lucky streak shouldn't promise miracles.</li>
 *   <li><b>Projection</b>: current + slope × weeks ahead (at most ±1 band), clamped to 0–9, rounded to the nearest half band.</li>
 *   <li><b>Confidence</b>: from the number of results (1–2 low, 3–5 medium, 6+ high).</li>
 * </ul>
 */
public final class BandPredictor {

    public record Point(Instant at, double band) {
    }

    public record Prediction(double current, double projected, double trendPerWeek, int samples, String confidence) {
    }

    static final double DECAY = 0.7;
    static final double MAX_SLOPE = 0.25;
    static final double MAX_CHANGE = 1.0;

    private BandPredictor() {
    }

    public static Prediction predict(List<Point> points, int weeksAhead) {
        if (points.isEmpty()) return null;
        List<Point> newestFirst = points.stream().sorted(Comparator.comparing(Point::at).reversed()).toList();

        double wSum = 0, bandSum = 0;
        double w = 1;
        for (Point p : newestFirst) {
            wSum += w;
            bandSum += w * p.band();
            w *= DECAY;
        }
        double current = bandSum / wSum;

        double slope = 0;
        Instant newest = newestFirst.getFirst().at();
        Instant oldest = newestFirst.getLast().at();
        if (newestFirst.size() >= 3 && Duration.between(oldest, newest).toHours() >= 24) {
            // x = weeks before the newest result (<= 0), weighted towards recent results
            double sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
            w = 1;
            for (Point p : newestFirst) {
                double x = -Duration.between(p.at(), newest).toMinutes() / (60.0 * 24 * 7);
                sw += w;
                sx += w * x;
                sy += w * p.band();
                sxx += w * x * x;
                sxy += w * x * p.band();
                w *= DECAY;
            }
            double denom = sw * sxx - sx * sx;
            if (Math.abs(denom) > 1e-9) slope = (sw * sxy - sx * sy) / denom;
            slope *= (double) points.size() / (points.size() + 3); // trust the trend more as results accumulate
            slope = Math.max(-MAX_SLOPE, Math.min(MAX_SLOPE, slope));
        }

        double projected = clamp(current + Math.max(-MAX_CHANGE, Math.min(MAX_CHANGE, slope * weeksAhead)));
        String confidence = points.size() >= 6 ? "high" : points.size() >= 3 ? "medium" : "low";
        return new Prediction(half(current), half(projected), Math.round(slope * 100) / 100.0, points.size(), confidence);
    }

    /** IELTS overall: mean of the skills, rounded to the nearest half band (.25 rounds up to .5, .75 up to the next band). */
    public static double overall(List<Double> skillBands) {
        double mean = skillBands.stream().mapToDouble(Double::doubleValue).average().orElse(0);
        return Math.floor(mean * 2 + 0.5) / 2;
    }

    static double half(double band) {
        return Math.round(clamp(band) * 2) / 2.0;
    }

    private static double clamp(double band) {
        return Math.max(0, Math.min(9, band));
    }
}
