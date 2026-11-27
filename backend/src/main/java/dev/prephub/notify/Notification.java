package dev.prephub.notify;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "notifications")
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long userId;
    private String kind;
    private String title;
    private String body;
    private String link;
    private Instant readAt;
    private Instant createdAt = Instant.now();

    protected Notification() {
    }

    public Notification(long userId, String kind, String title, String body, String link) {
        this.userId = userId;
        this.kind = kind;
        this.title = clip(title, 200);
        this.body = clip(body, 500);
        this.link = clip(link, 300);
    }

    private static String clip(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max - 1) + "…";
    }

    public Long getId() { return id; }
    public long getUserId() { return userId; }
    public String getKind() { return kind; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public String getLink() { return link; }
    public Instant getReadAt() { return readAt; }
    public Instant getCreatedAt() { return createdAt; }
}
