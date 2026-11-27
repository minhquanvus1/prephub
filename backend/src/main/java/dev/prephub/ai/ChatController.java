package dev.prephub.ai;

import dev.prephub.config.AppProperties;
import dev.prephub.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

/** The study assistant behind the chat bubble. Open to guests, rate limited per user or IP. */
@RestController
@RequestMapping("/api/v1/ai")
public class ChatController {

    private static final String SYSTEM = """
            You are the GoIELTS study assistant on goielts, a website with free IELTS and TOEIC practice tests \
            (Reading, Listening, Writing and Speaking).
            Help learners with English and exam preparation: explain grammar and vocabulary, give band-score advice, \
            suggest study plans, and explain how to use the site.
            Site facts: tests are on the home page ("Practice tests"); Reading and Listening are scored instantly; \
            Writing and Speaking tasks get band feedback; results are under "My results"; an account is free.
            Answer in the language the learner writes in (English or Vietnamese). Be concise: short paragraphs or a short list. \
            Never claim to give official IELTS or TOEIC scores. If asked about unrelated topics, steer back to English learning.""";

    public record ChatMessage(@Pattern(regexp = "user|assistant") String role, @NotBlank @Size(max = 4000) String content) {
    }

    public record ChatRequest(@jakarta.validation.constraints.NotNull @Size(min = 1, max = 20) List<@Valid ChatMessage> messages) {
    }

    public record ChatReply(String reply, boolean ai) {
    }

    public record AiStatus(boolean enabled) {
    }

    private final AiClient ai;
    private final RateLimiter limiter;
    private final AppProperties.Ai config;

    public ChatController(AiClient ai, RateLimiter limiter, AppProperties props) {
        this.ai = ai;
        this.limiter = limiter;
        this.config = props.ai();
    }

    @GetMapping("/status")
    public AiStatus status() {
        return new AiStatus(ai.enabled());
    }

    @PostMapping("/chat")
    public ChatReply chat(@Valid @RequestBody ChatRequest req, @AuthenticationPrincipal Jwt jwt, HttpServletRequest http) {
        String caller = jwt != null ? "u" + jwt.getSubject() : "ip" + http.getRemoteAddr();
        int perMinute = config == null ? 12 : Math.max(1, config.chatPerMinute());
        if (!limiter.tryAcquire("ai:" + caller, perMinute)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages. Please wait a minute and try again.");
        }
        // The conversation must start with the learner and end with the learner's new message.
        List<AiClient.Message> messages = req.messages().stream()
                .dropWhile(m -> !"user".equals(m.role()))
                .map(m -> new AiClient.Message(m.role(), m.content()))
                .toList();
        if (messages.isEmpty() || !"user".equals(messages.getLast().role())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The last message must come from the learner.");
        }
        return ai.complete(SYSTEM, messages, 700)
                .map(text -> new ChatReply(text.strip(), true))
                .orElseGet(() -> new ChatReply(FaqBot.answer(messages.getLast().content().toLowerCase(Locale.ROOT)), false));
    }
}
