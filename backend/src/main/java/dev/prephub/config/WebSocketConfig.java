package dev.prephub.config;

import dev.prephub.live.LiveSocketHandler;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final LiveSocketHandler handler;
    private final String publicBaseUrl;

    public WebSocketConfig(LiveSocketHandler handler, @Value("${app.public-base-url:http://localhost:5173}") String publicBaseUrl) {
        this.handler = handler;
        this.publicBaseUrl = publicBaseUrl;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        // Only our own site may open sockets (blocks cross-site WebSocket hijacking).
        registry.addHandler(handler, "/ws").setAllowedOrigins(publicBaseUrl.replaceAll("/+$", ""), "http://localhost:5173", "http://127.0.0.1:5173");
    }

    @Bean
    ServletServerContainerFactoryBean webSocketContainer() {
        var c = new ServletServerContainerFactoryBean();
        c.setMaxTextMessageBufferSize(128 * 1024);   // a hosted quiz pack fits easily
        c.setMaxSessionIdleTimeout(10 * 60_000L);    // clients ping every 25 s
        return c;
    }
}
