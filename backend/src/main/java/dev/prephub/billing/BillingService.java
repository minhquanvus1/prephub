package dev.prephub.billing;

import dev.prephub.auth.User;
import dev.prephub.auth.UserRepository;
import dev.prephub.common.Errors;
import dev.prephub.notify.NotificationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Premium and tutor-review credits, paid by bank transfer (VietQR). The learner scans a QR code whose transfer note
 * contains a unique order code; the bank-notification service (SePay) calls our webhook when money arrives and we
 * match code and amount. Each notification is processed once (idempotency table) and the order row is locked
 * while it is paid, so two notifications can never grant a plan twice.
 */
@Service
public class BillingService {

    public record OrderView(String code, String plan, String planName, long amount, String status, Instant createdAt, Instant paidAt,
                            String qrUrl, String bankName, String accountNo, String accountName) {
    }

    public record Entitlements(boolean premium, Instant premiumUntil, int tutorCredits) {
    }

    private static final Pattern CODE = Pattern.compile("GOI[A-Z0-9]{8}");
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final SecureRandom random = new SecureRandom();
    private final OrderRepository orders;
    private final PaymentEventRepository events;
    private final UserRepository users;
    private final NotificationService notifications;
    private final String bankId;
    private final String accountNo;
    private final String accountName;
    private final String qrImage;

    public BillingService(OrderRepository orders, PaymentEventRepository events, UserRepository users, NotificationService notifications,
                          @Value("${app.payment.bank-id:}") String bankId,
                          @Value("${app.payment.account-no:}") String accountNo,
                          @Value("${app.payment.account-name:}") String accountName,
                          @Value("${app.payment.qr-image:/payment-qr.png}") String qrImage) {
        this.qrImage = qrImage == null ? "" : qrImage.strip();
        this.orders = orders;
        this.events = events;
        this.users = users;
        this.notifications = notifications;
        this.bankId = bankId;
        this.accountNo = accountNo;
        this.accountName = accountName;
    }

    /**
     * Two ways to take payments:
     * <ul>
     *   <li><b>Static QR</b> (default): the owner's own bank QR image (frontend/public/payment-qr.png). The learner types the
     *       amount and the order code as the transfer note; an admin presses "Mark paid" when the money arrives.</li>
     *   <li><b>VietQR</b>: with PAYMENT_BANK_ID and PAYMENT_ACCOUNT_NO set, each order gets a QR with amount and note filled in,
     *       and the SePay webhook can confirm payments automatically.</li>
     * </ul>
     */
    public boolean configured() {
        return bankConfigured() || !qrImage.isBlank();
    }

    private boolean bankConfigured() {
        return !bankId.isBlank() && !accountNo.isBlank();
    }

    @Transactional(readOnly = true)
    public Entitlements entitlements(long userId) {
        return users.findById(userId)
                .map(u -> new Entitlements(u.isPremium(), u.getPremiumUntil(), u.getTutorCredits()))
                .orElse(new Entitlements(false, null, 0));
    }

    @Transactional(readOnly = true)
    public boolean isPremium(long userId) {
        return users.findById(userId).map(User::isPremium).orElse(false);
    }

    @Transactional
    public OrderView create(long userId, String planId) {
        Plan plan = Plan.parse(planId);
        if (plan == null) throw Errors.badRequest("Unknown plan.");
        if (!configured()) throw Errors.badRequest("Payments are not set up on this server yet.");
        // Reuse a recent unpaid order for the same plan instead of piling up new ones.
        Order order = orders.findFirstByUserIdAndPlanAndStatusAndCreatedAtAfterOrderByCreatedAtDesc(
                        userId, plan, Order.Status.PENDING, Instant.now().minus(1, ChronoUnit.DAYS))
                .orElseGet(() -> orders.save(new Order(newCode(), userId, plan)));
        return view(order);
    }

    @Transactional(readOnly = true)
    public OrderView get(long userId, String code) {
        return orders.findByCodeAndUserId(code, userId).map(this::view).orElseThrow(() -> Errors.notFound("Order"));
    }

    @Transactional(readOnly = true)
    public List<OrderView> mine(long userId) {
        return orders.findTop20ByUserIdOrderByCreatedAtDesc(userId).stream().map(this::view).toList();
    }

    /**
     * Handles one incoming bank transfer. Returns true if it paid an order.
     * @param providerId the bank service's id for this transaction (for idempotency)
     */
    @Transactional
    public boolean onTransfer(String providerId, String content, long amount, String bankRef, String rawPayload) {
        if (events.recordOnce(providerId, rawPayload) == 0) return false;   // already handled
        Matcher m = CODE.matcher(content == null ? "" : content.toUpperCase().replaceAll("[^A-Z0-9]", " "));
        if (!m.find()) return false;
        return orders.lockByCode(m.group()).map(o -> {
            if (!o.pay(amount, bankRef)) return false;
            grant(o);
            return true;
        }).orElse(false);
    }

    /** For admins: confirm a transfer by hand (e.g. while the webhook isn't set up). */
    @Transactional
    public void adminMarkPaid(String code) {
        Order o = orders.lockByCode(code).orElseThrow(() -> Errors.notFound("Order"));
        if (o.getStatus() == Order.Status.PAID) throw Errors.conflict("This order is already paid.");
        o.pay(o.getAmount(), "manual");
        grant(o);
    }

    @Transactional(readOnly = true)
    public List<OrderRepository.AdminOrderRow> recentOrders() {
        return orders.recent(PageRequest.of(0, 50));
    }

    /** Orders nobody paid within 24 hours. A late transfer can still be matched (see {@link Order#pay}). */
    @Transactional
    public int expireUnpaidOrders() {
        Instant now = Instant.now();
        return orders.expireUnpaid(now.minus(24, ChronoUnit.HOURS), now);
    }

    private void grant(Order o) {
        Plan plan = o.getPlan();
        users.grant(o.getUserId(), plan.premiumDays(), plan.tutorCredits());
        notifications.notify(o.getUserId(), "PAYMENT", "Payment received — thank you!",
                plan.displayName() + " is now active on your account (order " + o.getCode() + ").", "/premium");
    }

    private OrderView view(Order o) {
        String qr = bankConfigured()
                ? "https://img.vietqr.io/image/" + enc(bankId) + "-" + enc(accountNo) + "-compact2.png?amount=" + o.getAmount()
                  + "&addInfo=" + enc(o.getCode()) + "&accountName=" + enc(accountName)
                : qrImage.isBlank() ? null : qrImage;
        return new OrderView(o.getCode(), o.getPlan().name(), o.getPlan().displayName(), o.getAmount(), o.getStatus().name(),
                o.getCreatedAt(), o.getPaidAt(), qr, bankId, accountNo, accountName);
    }

    private String newCode() {
        StringBuilder sb = new StringBuilder("GOI");
        for (int i = 0; i < 8; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        return sb.toString();
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}
