package dev.prephub.ratelimit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Per-IP limits for every API call, checked before authentication so floods are rejected cheaply.
 * Login/register get a much tighter limit (password guessing). Answers 429 with Retry-After.
 * On Kubernetes the ingress also limits (k8s/base/ingress*.yaml); this layer protects any deployment.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20) // after ForwardedHeaderFilter, so getRemoteAddr is the real client IP
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimiter limiter;
    private final int apiPerMinute;
    private final int authPerMinute;

    public RateLimitFilter(RateLimiter limiter,
                           @Value("${app.rate-limit.api-per-minute:600}") int apiPerMinute,
                           @Value("${app.rate-limit.auth-per-minute:10}") int authPerMinute) {
        this.limiter = limiter;
        this.apiPerMinute = apiPerMinute;
        this.authPerMinute = authPerMinute;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String ip = request.getRemoteAddr();
        String uri = request.getRequestURI();
        boolean credentials = "POST".equals(request.getMethod())
                && (uri.equals("/api/v1/auth/login") || uri.equals("/api/v1/auth/register")
                    || uri.equals("/api/v1/auth/forgot-password") || uri.equals("/api/v1/auth/reset-password")
                    || uri.equals("/api/v1/auth/verify-email") || uri.equals("/api/v1/me/password"));
        boolean allowed = credentials
                ? limiter.tryAcquire("auth:" + ip, authPerMinute)
                : limiter.tryAcquire("api:" + ip, apiPerMinute);
        if (!allowed) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setContentType("application/problem+json");
            response.getWriter().write("""
                    {"type":"about:blank","title":"Too Many Requests","status":429,"detail":"%s"}"""
                    .formatted(credentials ? "Too many login attempts. Please wait a minute and try again."
                            : "Too many requests. Please slow down and try again in a minute."));
            return;
        }
        chain.doFilter(request, response);
    }
}
