package dev.prephub.auth;

import dev.prephub.auth.AuthDtos.AuthResponse;
import dev.prephub.auth.AuthDtos.LoginRequest;
import dev.prephub.auth.AuthDtos.RegisterRequest;
import dev.prephub.auth.AuthDtos.UserView;
import dev.prephub.common.CurrentUser;
import dev.prephub.common.Errors;
import dev.prephub.config.AppProperties;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private static final String REFRESH_COOKIE = "refresh_token";
    private static final String COOKIE_PATH = "/api/v1/auth";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final AppProperties props;
    private final dev.prephub.account.AccountService account;

    public AuthController(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokens, AppProperties props,
                          dev.prephub.account.AccountService account) {
        this.account = account;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
        this.props = props;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public AuthResponse register(@Valid @RequestBody RegisterRequest req, HttpServletResponse res) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw Errors.conflict("Email is already registered");
        }
        if (!Boolean.TRUE.equals(req.acceptTerms())) {
            throw Errors.badRequest("Please accept the Terms of Service and Privacy Policy to create an account.");
        }
        User user = new User(email, passwordEncoder.encode(req.password()), req.displayName().trim(), User.Role.LEARNER);
        user.acceptTerms();
        user = users.save(user);
        account.sendVerification(user);
        return issue(user, res);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req, HttpServletResponse res) {
        User user = users.findByEmailIgnoreCase(req.email().trim())
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> Errors.unauthorized("Wrong email or password"));
        return issue(user, res);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken, HttpServletResponse res) {
        if (refreshToken == null) throw Errors.unauthorized("No refresh token");
        User user = tokens.refreshUser(refreshToken, users)
                .orElseThrow(() -> Errors.unauthorized("Invalid refresh token"));
        return issue(user, res);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletResponse res) {
        res.addHeader(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString());
    }

    @GetMapping("/me")
    public UserView me(@AuthenticationPrincipal Jwt jwt) {
        return users.findById(CurrentUser.id(jwt)).map(UserView::of).orElseThrow(() -> Errors.notFound("User"));
    }

    public AuthResponse issue(User user, HttpServletResponse res) {
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(tokens.refreshToken(user), props.jwt().refreshTtl()).toString());
        return new AuthResponse(tokens.accessToken(user), UserView.of(user));
    }

    private ResponseCookie cookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(props.jwt().secureCookie())
                .sameSite("Lax")
                .path(COOKIE_PATH)
                .maxAge(maxAge)
                .build();
    }
}
