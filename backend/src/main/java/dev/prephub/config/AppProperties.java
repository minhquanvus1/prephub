package dev.prephub.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, String mediaBaseUrl, String publicBaseUrl, Attempt attempt, Seed seed, Ai ai) {

    public record Jwt(String secret, Duration accessTtl, Duration refreshTtl, boolean secureCookie) {
    }

    public record Attempt(int graceSeconds) {
    }

    public record Seed(boolean enabled, String adminEmail, String adminPassword) {
    }

    /** Anthropic Messages API. With no api key the app falls back to rule-based feedback and FAQ answers. */
    public record Ai(String apiKey, String model, String baseUrl, int chatPerMinute) {
        public boolean enabled() {
            return apiKey != null && !apiKey.isBlank();
        }
    }

    public String mediaUrl(String key) {
        if (key == null || key.isBlank()) return null;
        if (key.startsWith("http://") || key.startsWith("https://")) return key;
        return mediaBaseUrl.replaceAll("/+$", "") + "/" + key.replaceAll("^/+", "");
    }
}
