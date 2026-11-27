package dev.prephub.account;

import dev.prephub.account.AccountToken.Purpose;
import dev.prephub.auth.User;
import dev.prephub.auth.UserRepository;
import dev.prephub.common.Errors;
import dev.prephub.config.AppProperties;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

@Service
public class AccountService {

    static final Duration VERIFY_TTL = Duration.ofDays(3);
    static final Duration RESET_TTL = Duration.ofMinutes(30);
    /** Per address per hour, so the forms can't be used to flood someone's inbox. */
    static final int MAX_EMAILS_PER_HOUR = 3;

    private final UserRepository users;
    private final AccountTokens tokens;
    private final MailService mail;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    public AccountService(UserRepository users, AccountTokens tokens, MailService mail, PasswordEncoder encoder, AppProperties props) {
        this.users = users;
        this.tokens = tokens;
        this.mail = mail;
        this.encoder = encoder;
        this.props = props;
    }

    @Transactional
    public void sendVerification(User user) {
        if (user.isEmailVerified() || tokens.sentInLastHour(user.getId(), Purpose.VERIFY_EMAIL) >= MAX_EMAILS_PER_HOUR) return;
        String link = link("/verify-email", tokens.issue(user.getId(), Purpose.VERIFY_EMAIL, VERIFY_TTL));
        mail.send(user.getEmail(), "Confirm your email for GoIELTS",
                "Hi " + user.getDisplayName() + ",\n\nConfirm your email address by opening this link (valid for 3 days):\n" + link
                        + "\n\nIf you didn't create a GoIELTS account, ignore this email.",
                MailService.layout("Confirm your email", "Hi " + MailService.esc(user.getDisplayName())
                                + ", thanks for joining GoIELTS. Confirm your address so you can recover your account and receive tutor feedback.",
                        "Confirm email", link, "If you didn't create a GoIELTS account, you can ignore this email."));
    }

    /** Always succeeds from the caller's point of view, so the form can't be used to find out who has an account. */
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(email.trim()).ifPresent(user -> {
            if (tokens.sentInLastHour(user.getId(), Purpose.RESET_PASSWORD) >= MAX_EMAILS_PER_HOUR) return;
            String link = link("/reset-password", tokens.issue(user.getId(), Purpose.RESET_PASSWORD, RESET_TTL));
            mail.send(user.getEmail(), "Reset your GoIELTS password",
                    "Hi " + user.getDisplayName() + ",\n\nChoose a new password with this link (valid for 30 minutes):\n" + link
                            + "\n\nIf you didn't ask for this, ignore this email. Your password stays the same.",
                    MailService.layout("Reset your password", "Hi " + MailService.esc(user.getDisplayName())
                                    + ", someone (hopefully you) asked to reset your GoIELTS password. The link works once, for 30 minutes.",
                            "Choose a new password", link, "If you didn't ask for this, ignore this email. Your password stays the same."));
        });
    }

    @Transactional
    public User resetPassword(String token, String newPassword) {
        long userId = tokens.consume(token, Purpose.RESET_PASSWORD)
                .orElseThrow(() -> Errors.badRequest("This reset link is invalid or has expired. Please request a new one."));
        User user = users.findById(userId).orElseThrow(() -> Errors.notFound("User"));
        user.changePasswordHash(encoder.encode(newPassword));
        user.markEmailVerified();   // they proved they own the inbox
        return users.save(user);
    }

    @Transactional
    public User verifyEmail(String token) {
        long userId = tokens.consume(token, Purpose.VERIFY_EMAIL)
                .orElseThrow(() -> Errors.badRequest("This confirmation link is invalid or has expired. Send yourself a new one from your account menu."));
        User user = users.findById(userId).orElseThrow(() -> Errors.notFound("User"));
        user.markEmailVerified();
        return users.save(user);
    }

    @Transactional
    public User changePassword(long userId, String current, String next) {
        User user = users.findById(userId).orElseThrow(() -> Errors.notFound("User"));
        if (!encoder.matches(current, user.getPasswordHash())) throw Errors.badRequest("Your current password is not correct.");
        user.changePasswordHash(encoder.encode(next));
        return users.save(user);
    }

    private String link(String path, String token) {
        return props.publicBaseUrl().replaceAll("/+$", "") + path + "?token=" + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }
}
