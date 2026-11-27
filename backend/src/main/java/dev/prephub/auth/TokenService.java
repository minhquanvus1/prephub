package dev.prephub.auth;

import dev.prephub.config.AppProperties;
import dev.prephub.config.SecurityConfig;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
public class TokenService {

    private static final String ISSUER = "prephub";
    private static final String PASSWORD_STAMP = "pws";

    private final JwtEncoder encoder;
    private final JwtDecoder refreshDecoder;
    private final AppProperties props;

    public TokenService(JwtEncoder encoder, SecretKey key, AppProperties props) {
        this.encoder = encoder;
        this.refreshDecoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        this.props = props;
    }

    public String accessToken(User user) {
        return encode(user, SecurityConfig.ACCESS, props.jwt().accessTtl(), List.of(user.getRole().name()));
    }

    public String refreshToken(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(ISSUER).issuedAt(now).expiresAt(now.plus(props.jwt().refreshTtl()))
                .subject(String.valueOf(user.getId()))
                .claim(SecurityConfig.TOKEN_TYPE_CLAIM, SecurityConfig.REFRESH)
                .claim(PASSWORD_STAMP, passwordStamp(user))
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    /**
     * Returns the user if the token is a valid, unexpired refresh token issued since the user's last password change.
     * The token carries a short fingerprint of the password hash, so changing or resetting the password signs out
     * every other device without a token blacklist.
     */
    public Optional<User> refreshUser(String token, UserRepository users) {
        try {
            Jwt jwt = refreshDecoder.decode(token);
            if (!SecurityConfig.REFRESH.equals(jwt.getClaimAsString(SecurityConfig.TOKEN_TYPE_CLAIM))) return Optional.empty();
            String stamp = jwt.getClaimAsString(PASSWORD_STAMP);
            return users.findById(Long.parseLong(jwt.getSubject()))
                    .filter(u -> stamp == null || stamp.equals(passwordStamp(u)));
        } catch (JwtException | NumberFormatException e) {
            return Optional.empty();
        }
    }

    static String passwordStamp(User u) {
        try {
            byte[] d = java.security.MessageDigest.getInstance("SHA-256").digest(u.getPasswordHash().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(d, 0, 8);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Returns the user id if the token is a valid, unexpired refresh token. */
    public Optional<Long> parseRefreshToken(String token) {
        try {
            Jwt jwt = refreshDecoder.decode(token);
            if (!SecurityConfig.REFRESH.equals(jwt.getClaimAsString(SecurityConfig.TOKEN_TYPE_CLAIM))) {
                return Optional.empty();
            }
            return Optional.of(Long.parseLong(jwt.getSubject()));
        } catch (JwtException | NumberFormatException e) {
            return Optional.empty();
        }
    }

    private String encode(User user, String type, Duration ttl, List<String> roles) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .issuedAt(now)
                .expiresAt(now.plus(ttl))
                .subject(String.valueOf(user.getId()))
                .claim(SecurityConfig.TOKEN_TYPE_CLAIM, type)
                .claim("roles", roles)
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
