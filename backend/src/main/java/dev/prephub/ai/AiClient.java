package dev.prephub.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Minimal client for the Anthropic Messages API (no extra library). Calls block, which is fine on virtual threads.
 * Every method returns empty when AI is not configured or the call fails, so callers can fall back.
 */
@Component
public class AiClient {

    private static final Logger log = LoggerFactory.getLogger(AiClient.class);

    public record Message(String role, String content) {
    }

    private final AppProperties.Ai config;
    private final ObjectMapper objectMapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public AiClient(AppProperties props, ObjectMapper objectMapper) {
        this.config = props.ai();
        this.objectMapper = objectMapper;
    }

    public boolean enabled() {
        return config != null && config.enabled();
    }

    public Optional<String> complete(String system, List<Message> messages, int maxTokens) {
        if (!enabled()) return Optional.empty();
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "model", config.model(),
                    "max_tokens", maxTokens,
                    "system", system,
                    "messages", messages));
            HttpRequest request = HttpRequest.newBuilder(URI.create(config.baseUrl().replaceAll("/+$", "") + "/v1/messages"))
                    .timeout(Duration.ofSeconds(90))
                    .header("content-type", "application/json")
                    .header("x-api-key", config.apiKey())
                    .header("anthropic-version", "2023-06-01")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = sendWithRetry(request);
            if (response.statusCode() != 200) {
                log.warn("AI call failed: HTTP {} {}", response.statusCode(), abbreviate(response.body()));
                return Optional.empty();
            }
            JsonNode root = objectMapper.readTree(response.body());
            StringBuilder text = new StringBuilder();
            for (JsonNode block : root.path("content")) {
                if ("text".equals(block.path("type").asText())) text.append(block.path("text").asText());
            }
            return text.isEmpty() ? Optional.empty() : Optional.of(text.toString());
        } catch (IOException e) {
            log.warn("AI call failed: {}", e.toString());
            return Optional.empty();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        }
    }

    /**
     * Retries overloads and transient errors (429, 500, 502, 503, 504, 529) and network failures,
     * up to 3 attempts with exponential backoff, honouring a short Retry-After.
     */
    private HttpResponse<String> sendWithRetry(HttpRequest request) throws IOException, InterruptedException {
        long backoffMs = 800;
        for (int attempt = 1; ; attempt++) {
            try {
                HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
                int code = response.statusCode();
                boolean transientError = code == 429 || code == 500 || code == 502 || code == 503 || code == 504 || code == 529;
                if (!transientError || attempt == 3) return response;
                long wait = response.headers().firstValue("retry-after")
                        .map(v -> {
                            try {
                                return Long.parseLong(v.trim()) * 1000;
                            } catch (NumberFormatException e) {
                                return 0L;
                            }
                        })
                        .filter(ms -> ms > 0 && ms <= 5000)
                        .orElse(backoffMs);
                log.info("AI call got HTTP {}, retrying in {} ms (attempt {}/3)", code, wait, attempt);
                Thread.sleep(wait);
            } catch (IOException e) {
                if (attempt == 3) throw e;
                log.info("AI call failed ({}), retrying in {} ms (attempt {}/3)", e.toString(), backoffMs, attempt);
                Thread.sleep(backoffMs);
            }
            backoffMs *= 2;
        }
    }

    private static String abbreviate(String s) {
        return s == null ? "" : s.length() > 300 ? s.substring(0, 300) + "…" : s;
    }
}
