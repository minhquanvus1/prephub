package dev.prephub.exam;

/** Holder for the small exam enums so they stay in one place. */
public final class ExamEnums {

    private ExamEnums() {
    }

    public enum ExamType { IELTS, TOEIC }

    public enum Skill { LISTENING, READING }

    public enum ExamStatus { DRAFT, PUBLISHED }
}
