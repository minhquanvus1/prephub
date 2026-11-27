package dev.prephub.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationStartedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * With APP_PRODUCTION=true the server refuses to start while any development default is still in place,
 * so a forgotten setting can't ship a guessable admin password or JWT secret.
 */
@Component
public class ProductionGuard {

    private final boolean production;
    private final AppProperties props;
    private final String dbPassword;
    private final String publicBaseUrl;

    public ProductionGuard(@Value("${app.production:false}") boolean production, AppProperties props,
                           @Value("${spring.datasource.password:}") String dbPassword,
                           @Value("${app.public-base-url:}") String publicBaseUrl) {
        this.production = production;
        this.props = props;
        this.dbPassword = dbPassword;
        this.publicBaseUrl = publicBaseUrl;
    }

    @EventListener(ApplicationStartedEvent.class)
    public void check() {
        if (!production) return;
        List<String> problems = new ArrayList<>();
        if (props.jwt().secret().contains("dev-only") || props.jwt().secret().length() < 40) problems.add("JWT_SECRET (use 48+ random characters)");
        if (!props.jwt().secureCookie()) problems.add("JWT_SECURE_COOKIE=true");
        if (props.seed().adminPassword() == null || props.seed().adminPassword().equals("admin12345") || props.seed().adminPassword().length() < 12)
            problems.add("ADMIN_PASSWORD (12+ characters)");
        if ("prephub".equals(dbPassword)) problems.add("DB_PASSWORD");
        if (publicBaseUrl == null || !publicBaseUrl.startsWith("https://")) problems.add("PUBLIC_BASE_URL (your https:// address)");
        if (!problems.isEmpty()) {
            throw new IllegalStateException("APP_PRODUCTION=true but these settings still have development values: " + String.join(", ", problems));
        }
    }
}
