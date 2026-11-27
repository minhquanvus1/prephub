package dev.prephub.insights;

import dev.prephub.insights.BandPredictor.Point;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BandPredictorTest {

    private static final Instant NOW = Instant.parse("2026-11-26T00:00:00Z");

    private static Point at(int weeksAgo, double band) {
        return new Point(NOW.minus(weeksAgo * 7L, ChronoUnit.DAYS), band);
    }

    @Test
    void noDataGivesNoPrediction() {
        assertNull(BandPredictor.predict(List.of(), 4));
    }

    @Test
    void singleResultHasNoTrendAndLowConfidence() {
        var p = BandPredictor.predict(List.of(at(0, 6.0)), 4);
        assertEquals(6.0, p.current());
        assertEquals(6.0, p.projected());
        assertEquals(0, p.trendPerWeek());
        assertEquals("low", p.confidence());
    }

    @Test
    void steadyImprovementProjectsUpwards() {
        var p = BandPredictor.predict(List.of(at(3, 5.0), at(2, 5.5), at(1, 6.0), at(0, 6.5)), 4);
        assertTrue(p.trendPerWeek() > 0.1, "slope " + p.trendPerWeek());
        assertTrue(p.projected() > p.current());
        assertEquals("medium", p.confidence());
    }

    @Test
    void trendIsCappedAndBandsStayInRange() {
        var p = BandPredictor.predict(List.of(at(2, 3.0), at(1, 6.0), at(0, 9.0)), 4);
        assertTrue(p.trendPerWeek() <= 0.25);
        assertTrue(p.projected() - p.current() <= 1.0);
    }

    @Test
    void overallUsesIeltsRounding() {
        assertEquals(6.5, BandPredictor.overall(List.of(6.0, 6.5, 6.5, 6.0))); // 6.25 -> 6.5
        assertEquals(7.0, BandPredictor.overall(List.of(6.5, 7.0, 7.0, 7.0))); // 6.875 -> 7.0
        assertEquals(6.0, BandPredictor.overall(List.of(6.0, 6.0, 6.0, 6.0)));
    }
}
