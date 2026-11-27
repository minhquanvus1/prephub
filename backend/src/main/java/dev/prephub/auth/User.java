package dev.prephub.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * {@code @DynamicUpdate}: an UPDATE only writes the columns that changed. Credits and Premium are changed by
 * single atomic statements elsewhere, so saving a user after (say) a password change never overwrites them.
 */
@Entity
@org.hibernate.annotations.DynamicUpdate
@Table(name = "users")
public class User {

    public enum Role { LEARNER, TUTOR, ADMIN }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String passwordHash;
    private String displayName;
    @Enumerated(EnumType.STRING)
    private Role role;
    private Instant createdAt = Instant.now();
    private boolean emailVerified;
    private Instant termsAcceptedAt;
    private Instant premiumUntil;
    private int tutorCredits;

    protected User() {
    }

    public User(String email, String passwordHash, String displayName, Role role) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.displayName = displayName;
        this.role = role;
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getDisplayName() { return displayName; }
    public Role getRole() { return role; }
    public Instant getCreatedAt() { return createdAt; }
    public boolean isEmailVerified() { return emailVerified; }
    public Instant getTermsAcceptedAt() { return termsAcceptedAt; }
    public void markEmailVerified() { this.emailVerified = true; }
    public Instant getPremiumUntil() { return premiumUntil; }
    public int getTutorCredits() { return tutorCredits; }
    public boolean isPremium() { return premiumUntil != null && premiumUntil.isAfter(Instant.now()); }
    public void changeRole(Role role) { this.role = role; }
    public void changePasswordHash(String hash) { this.passwordHash = hash; }
    public void acceptTerms() { this.termsAcceptedAt = Instant.now(); }
}
