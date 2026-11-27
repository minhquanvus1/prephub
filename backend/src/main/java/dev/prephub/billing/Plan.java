package dev.prephub.billing;

/** What a learner can buy. Adding a plan is one new constant (open for extension, nothing else changes). */
public enum Plan {
    PREMIUM_MONTH("Premium · 1 month", 99_000, 30, 0, "Unlimited AI scoring, all premium tests, priority support"),
    PREMIUM_YEAR("Premium · 12 months", 799_000, 365, 2, "Everything in Premium for a year + 2 tutor reviews"),
    TUTOR_1("1 tutor review", 149_000, 0, 1, "A real IELTS teacher grades one Writing or Speaking answer"),
    TUTOR_5("5 tutor reviews", 599_000, 0, 5, "Five human reviews — save 20%");

    private final String displayName;
    private final long amountVnd;
    private final int premiumDays;
    private final int tutorCredits;
    private final String description;

    Plan(String displayName, long amountVnd, int premiumDays, int tutorCredits, String description) {
        this.displayName = displayName;
        this.amountVnd = amountVnd;
        this.premiumDays = premiumDays;
        this.tutorCredits = tutorCredits;
        this.description = description;
    }

    public String displayName() { return displayName; }
    public long amountVnd() { return amountVnd; }
    public int premiumDays() { return premiumDays; }
    public int tutorCredits() { return tutorCredits; }
    public String description() { return description; }

    /** Public JSON shape (kept identical to the original API). */
    public record View(String id, String name, long amountVnd, int premiumDays, int tutorCredits, String description) {
    }

    public View view() {
        return new View(name(), displayName, amountVnd, premiumDays, tutorCredits, description);
    }

    public static Plan parse(String id) {
        try {
            return Plan.valueOf(id);
        } catch (IllegalArgumentException | NullPointerException e) {
            return null;
        }
    }
}
