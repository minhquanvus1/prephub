package dev.prephub.billing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.prephub.common.CurrentUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.List;
import java.util.Map;

@RestController
public class BillingController {

    public record PlansView(boolean paymentsEnabled, Collection<Plan.View> plans) {
    }

    public record CreateOrder(String plan) {
    }

    private final BillingService billing;
    private final ObjectMapper objectMapper;
    private final String webhookKey;

    public BillingController(BillingService billing, ObjectMapper objectMapper, @Value("${app.payment.webhook-key:}") String webhookKey) {
        this.billing = billing;
        this.objectMapper = objectMapper;
        this.webhookKey = webhookKey;
    }

    @GetMapping("/api/v1/billing/plans")
    public PlansView plans() {
        return new PlansView(billing.configured(), java.util.Arrays.stream(Plan.values())
                .sorted(java.util.Comparator.comparingLong(Plan::amountVnd)).map(Plan::view).toList());
    }

    @GetMapping("/api/v1/me/entitlements")
    public BillingService.Entitlements entitlements(@AuthenticationPrincipal Jwt jwt) {
        return billing.entitlements(CurrentUser.id(jwt));
    }

    @PostMapping("/api/v1/billing/orders")
    public BillingService.OrderView create(@RequestBody CreateOrder req, @AuthenticationPrincipal Jwt jwt) {
        return billing.create(CurrentUser.id(jwt), req.plan());
    }

    @GetMapping("/api/v1/billing/orders/{code}")
    public BillingService.OrderView order(@PathVariable String code, @AuthenticationPrincipal Jwt jwt) {
        return billing.get(CurrentUser.id(jwt), code);
    }

    @GetMapping("/api/v1/billing/orders")
    public List<BillingService.OrderView> mine(@AuthenticationPrincipal Jwt jwt) {
        return billing.mine(CurrentUser.id(jwt));
    }

    /**
     * SePay webhook (https://sepay.vn): called for every incoming transfer to the linked bank account.
     * Authenticated with "Authorization: Apikey <key>" (compared in constant time). Always answers 200 for
     * valid calls so SePay doesn't retry transfers that simply aren't ours.
     */
    @PostMapping("/api/v1/billing/webhook/sepay")
    public ResponseEntity<Map<String, Object>> sepay(@RequestHeader(value = "Authorization", required = false) String auth, @RequestBody String body)
            throws IOException {
        if (webhookKey.isBlank() || auth == null
                || !MessageDigest.isEqual(auth.trim().getBytes(StandardCharsets.UTF_8), ("Apikey " + webhookKey).getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("success", false));
        }
        JsonNode n = objectMapper.readTree(body);
        if (!"in".equals(n.path("transferType").asText())) return ResponseEntity.ok(Map.of("success", true));
        boolean paid = billing.onTransfer("sepay:" + n.path("id").asText(), n.path("content").asText(""), n.path("transferAmount").asLong(),
                n.path("referenceCode").asText(null), body);
        return ResponseEntity.ok(Map.of("success", true, "matched", paid));
    }

    // ---------------------------------------------------------------- admin

    @GetMapping("/api/v1/admin/billing/orders")
    public List<OrderRepository.AdminOrderRow> recent() {
        return billing.recentOrders();
    }

    @PostMapping("/api/v1/admin/billing/orders/{code}/mark-paid")
    public void markPaid(@PathVariable String code) {
        billing.adminMarkPaid(code);
    }
}
