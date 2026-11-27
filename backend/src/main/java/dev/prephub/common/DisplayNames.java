package dev.prephub.common;

/** How learners' names appear in public places (leaderboards, reviews, stories, forum). */
public final class DisplayNames {

    private DisplayNames() {
    }

    /** "Nguyen Van An" → "Nguyen A." — recognisable without exposing the full name. */
    public static String shortName(String name) {
        if (name == null || name.isBlank()) return "Learner";
        String[] parts = name.strip().split("\\s+");
        return parts.length == 1 ? parts[0] : parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
    }
}
