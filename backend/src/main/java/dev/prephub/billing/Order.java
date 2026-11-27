package dev.prephub.billing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/** A bank-transfer order. The code goes in the transfer note; the bank webhook matches it. */
@Entity(name = "PaymentOrder")   // "Order" is an HQL keyword
@Table(name = "orders")
public class Order {

    public enum Status { PENDING, PAID, EXPIRED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(unique = true)
    private String code;
    private long userId;
    @Enumerated(EnumType.STRING)
    private Plan plan;
    private long amount;
    @Enumerated(EnumType.STRING)
    private Status status = Status.PENDING;
    private Instant createdAt = Instant.now();
    private Instant paidAt;
    private String bankRef;
    private Instant expiredAt;

    protected Order() {
    }

    Order(String code, long userId, Plan plan) {
        this.code = code;
        this.userId = userId;
        this.plan = plan;
        this.amount = plan.amountVnd();
    }

    /** Pays the order if it is still open and the transfer covers the price. */
    boolean pay(long transferred, String bankRef) {
        if (status == Status.PAID || transferred < amount) return false;
        this.status = Status.PAID;     // a late payment of an EXPIRED order still counts: the money arrived
        this.paidAt = Instant.now();
        this.bankRef = bankRef;
        return true;
    }

    public String getCode() { return code; }
    public long getUserId() { return userId; }
    public Plan getPlan() { return plan; }
    public long getAmount() { return amount; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getPaidAt() { return paidAt; }
}
