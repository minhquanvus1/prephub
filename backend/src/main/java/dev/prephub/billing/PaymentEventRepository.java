package dev.prephub.billing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentEventRepository extends JpaRepository<PaymentEvent, String> {

    /**
     * Idempotency gate for bank notifications: returns 1 the first time an id is seen, 0 for a repeat.
     * INSERT … ON CONFLICT DO NOTHING is atomic, so two deliveries of the same notification can't both pass.
     */
    @Modifying
    @Query(value = "insert into payment_events (provider_id, payload) values (:id, :payload) on conflict do nothing", nativeQuery = true)
    int recordOnce(@Param("id") String providerId, @Param("payload") String payload);
}
