package dev.prephub.billing;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/** Raw bank notification, kept for auditing. Primary key = the provider's transaction id. */
@Entity
@Table(name = "payment_events")
public class PaymentEvent {

    @Id
    private String providerId;
    private String payload;
    private Instant receivedAt;

    protected PaymentEvent() {
    }

    public String getProviderId() { return providerId; }
    public Instant getReceivedAt() { return receivedAt; }
}
