package dev.prephub.billing;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    record AdminOrderRow(String code, String email, Plan plan, long amount, Order.Status status, Instant createdAt, Instant paidAt) {
    }

    Optional<Order> findByCodeAndUserId(String code, long userId);

    List<Order> findTop20ByUserIdOrderByCreatedAtDesc(long userId);

    Optional<Order> findFirstByUserIdAndPlanAndStatusAndCreatedAtAfterOrderByCreatedAtDesc(long userId, Plan plan, Order.Status status, Instant after);

    /** SELECT … FOR UPDATE: concurrent notifications for the same order are processed one after another. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from PaymentOrder o where o.code = :code")
    Optional<Order> lockByCode(@Param("code") String code);

    @Query("""
            select new dev.prephub.billing.OrderRepository$AdminOrderRow(o.code, u.email, o.plan, o.amount, o.status, o.createdAt, o.paidAt)
            from PaymentOrder o join User u on u.id = o.userId order by o.createdAt desc""")
    List<AdminOrderRow> recent(Pageable page);

    @Modifying
    @Query("""
            update PaymentOrder o set o.status = dev.prephub.billing.Order.Status.EXPIRED, o.expiredAt = :now
            where o.status = dev.prephub.billing.Order.Status.PENDING and o.createdAt < :before""")
    int expireUnpaid(@Param("before") Instant before, @Param("now") Instant now);
}
