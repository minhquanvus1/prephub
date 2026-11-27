package dev.prephub.account;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

/**
 * Sends transactional email (verify address, reset password, weekly summary).
 * With no SMTP host configured (local dev) the email is written to the log instead, so links can still be clicked.
 * Sending happens on a virtual thread: the request never waits on the mail server, and "forgot password"
 * answers in the same time whether or not the address exists.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final String host;
    private final String from;

    public MailService(ObjectProvider<JavaMailSender> sender,
                       @Value("${spring.mail.host:}") String host,
                       @Value("${app.mail.from:GoIELTS <no-reply@goielts.local>}") String from) {
        this.sender = sender;
        this.host = host;
        this.from = from;
    }

    public boolean configured() {
        return host != null && !host.isBlank() && sender.getIfAvailable() != null;
    }

    public void send(String to, String subject, String text, String html) {
        if (!configured()) {
            log.info("[mail:dev] To: {} | Subject: {}\n{}", to, subject, text);
            return;
        }
        Thread.ofVirtual().name("mail").start(() -> {
            for (int attempt = 1; attempt <= 3; attempt++) {
                try {
                    var msg = sender.getObject().createMimeMessage();
                    var h = new MimeMessageHelper(msg, true, StandardCharsets.UTF_8.name());
                    h.setFrom(from);
                    h.setTo(to);
                    h.setSubject(subject);
                    h.setText(text, html);
                    sender.getObject().send(msg);
                    return;
                } catch (Exception e) {
                    if (attempt == 3) log.warn("Could not send '{}' to {}", subject, to, e);
                    else sleep(500L * attempt * attempt);
                }
            }
        });
    }

    /** A simple branded layout with one call-to-action button. */
    public static String layout(String heading, String paragraph, String buttonText, String url, String footnote) {
        String btn = url == null ? "" : """
                <p style="margin:28px 0"><a href="%s" style="background:#2563eb;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block">%s</a></p>
                <p style="font-size:12px;color:#64748b">Or paste this link into your browser:<br><span style="word-break:break-all">%s</span></p>"""
                .formatted(url, esc(buttonText), url);
        return """
                <div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0f172a">
                  <div style="font-size:22px;font-weight:800;color:#2563eb;margin-bottom:18px">GoIELTS</div>
                  <h1 style="font-size:20px;margin:0 0 12px">%s</h1>
                  <p style="line-height:1.6;margin:0">%s</p>
                  %s
                  <p style="font-size:12px;color:#94a3b8;margin-top:28px">%s</p>
                </div>""".formatted(esc(heading), paragraph, btn, esc(footnote == null ? "" : footnote));
    }

    static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
