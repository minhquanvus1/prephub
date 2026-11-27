package dev.prephub.exam;

public enum QuestionType {
    /** Radio buttons. Also used for True/False/Not Given and matching questions. */
    SINGLE_CHOICE,
    /** Checkboxes ("choose N"). Correct only if the chosen set equals the correct set. */
    MULTI_CHOICE,
    /** Free text. Correct if it matches any accepted answer (trimmed, case-insensitive, spaces collapsed). */
    FILL_BLANK
}
