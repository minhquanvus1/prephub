package dev.prephub.account;

import dev.prephub.auth.AuthController;
import dev.prephub.auth.AuthDtos.AuthResponse;
import dev.prephub.auth.AuthDtos.ChangePasswordRequest;
import dev.prephub.auth.AuthDtos.ForgotPasswordRequest;
import dev.prephub.auth.AuthDtos.ResetPasswordRequest;
import dev.prephub.auth.AuthDtos.TokenRequest;
import dev.prephub.auth.AuthDtos.UserView;
import dev.prephub.auth.UserRepository;
import dev.prephub.common.CurrentUser;
import dev.prephub.common.Errors;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Email confirmation and password recovery. The public endpoints share the tight per-IP "auth" rate limit. */
@RestController
public class AccountController {

    private final AccountService account;
    private final UserRepository users;
    private final AuthController auth;

    public AccountController(AccountService account, UserRepository users, AuthController auth) {
        this.account = account;
        this.users = users;
        this.auth = auth;
    }

    @PostMapping("/api/v1/auth/forgot-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgot(@Valid @RequestBody ForgotPasswordRequest req) {
        account.forgotPassword(req.email());
    }

    /** Sets the new password and signs the user in on this device; every other device is signed out. */
    @PostMapping("/api/v1/auth/reset-password")
    public AuthResponse reset(@Valid @RequestBody ResetPasswordRequest req, HttpServletResponse res) {
        return auth.issue(account.resetPassword(req.token(), req.password()), res);
    }

    @PostMapping("/api/v1/auth/verify-email")
    public UserView verify(@Valid @RequestBody TokenRequest req) {
        return UserView.of(account.verifyEmail(req.token()));
    }

    @PostMapping("/api/v1/me/resend-verification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resend(@AuthenticationPrincipal Jwt jwt) {
        account.sendVerification(users.findById(CurrentUser.id(jwt)).orElseThrow(() -> Errors.notFound("User")));
    }

    @PostMapping("/api/v1/me/password")
    public AuthResponse changePassword(@Valid @RequestBody ChangePasswordRequest req, @AuthenticationPrincipal Jwt jwt, HttpServletResponse res) {
        return auth.issue(account.changePassword(CurrentUser.id(jwt), req.currentPassword(), req.newPassword()), res);
    }
}
