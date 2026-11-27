package dev.prephub.auth;

import dev.prephub.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * "Continue with Google / Facebook". Each provider is switched on only when its client id and secret are set
 * (GOOGLE_CLIENT_ID/SECRET, FACEBOOK_CLIENT_ID/SECRET). After the provider confirms the email, we find or create
 * the account, set the usual refresh cookie and send the browser back to the app, which then logs in silently.
 */
@Configuration
@RestController
public class SocialLoginConfig {

    private final List<ClientRegistration> registrations = new ArrayList<>();

    public SocialLoginConfig(@Value("${app.oauth.google.client-id:}") String googleId, @Value("${app.oauth.google.client-secret:}") String googleSecret,
                             @Value("${app.oauth.facebook.client-id:}") String fbId, @Value("${app.oauth.facebook.client-secret:}") String fbSecret) {
        if (!googleId.isBlank() && !googleSecret.isBlank()) {
            registrations.add(CommonOAuth2Provider.GOOGLE.getBuilder("google").clientId(googleId).clientSecret(googleSecret)
                    .scope("openid", "email", "profile").build());
        }
        if (!fbId.isBlank() && !fbSecret.isBlank()) {
            registrations.add(CommonOAuth2Provider.FACEBOOK.getBuilder("facebook").clientId(fbId).clientSecret(fbSecret)
                    .scope("public_profile", "email").build());
        }
    }

    @GetMapping("/api/v1/auth/providers")
    public Map<String, Boolean> providers() {
        return Map.of("google", has("google"), "facebook", has("facebook"));
    }

    private boolean has(String id) {
        return registrations.stream().anyMatch(r -> r.getRegistrationId().equals(id));
    }

    @Bean
    @Order(1)
    SecurityFilterChain socialLoginChain(HttpSecurity http, UserRepository users, PasswordEncoder encoder, TokenService tokens,
                                         AppProperties props, TransactionTemplate tx) throws Exception {
        http.securityMatcher("/oauth2/**", "/login/oauth2/**").csrf(c -> c.disable());
        if (registrations.isEmpty()) {
            http.authorizeHttpRequests(a -> a.anyRequest().denyAll());
            return http.build();
        }
        String app = props.publicBaseUrl().replaceAll("/+$", "");
        http.authorizeHttpRequests(a -> a.anyRequest().permitAll())
                .oauth2Login(o -> o
                        .clientRegistrationRepository(new InMemoryClientRegistrationRepository(registrations))
                        .successHandler((req, res, auth) -> onSuccess(req, res, auth, users, encoder, tokens, props, tx, app))
                        .failureHandler((req, res, ex) -> res.sendRedirect(app + "/login?social=failed")));
        return http.build();
    }

    /**
     * Google/Facebook proved this person owns the address. If an unconfirmed password account already used it,
     * whoever set that password never proved ownership, so that password (and its sessions) stop working.
     */
    private static User verified(UserRepository users, PasswordEncoder encoder, User u) {
        if (!u.isEmailVerified()) {
            u.changePasswordHash(encoder.encode(UUID.randomUUID().toString()));
            u.markEmailVerified();
            if (u.getTermsAcceptedAt() == null) u.acceptTerms();   // the social buttons sit under the Terms notice
            return users.save(u);
        }
        return u;
    }

    private static void onSuccess(HttpServletRequest req, HttpServletResponse res, Authentication auth, UserRepository users,
                                  PasswordEncoder encoder, TokenService tokens, AppProperties props, TransactionTemplate tx, String app)
            throws IOException {
        OAuth2User principal = (OAuth2User) auth.getPrincipal();
        String email = principal.getAttribute("email");
        if (email == null || email.isBlank()) {
            res.sendRedirect(app + "/login?social=noemail");
            return;
        }
        String name = principal.getAttribute("name");
        // Google and Facebook only hand out addresses they have verified.
        User user = tx.execute(s -> verified(users, encoder, users.findByEmailIgnoreCase(email).orElseGet(() -> users.save(new User(email.toLowerCase(),
                encoder.encode(UUID.randomUUID().toString()), name == null || name.isBlank() ? email.split("@")[0] : name, User.Role.LEARNER)))));
        // The OAuth handshake used a session; our app is token-based, so drop it.
        if (req.getSession(false) != null) req.getSession(false).invalidate();
        res.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("refresh_token", tokens.refreshToken(user))
                .httpOnly(true).secure(props.jwt().secureCookie()).sameSite("Lax").path("/api/v1/auth")
                .maxAge(props.jwt().refreshTtl()).build().toString());
        res.sendRedirect(app + "/auth/social");
    }
}
