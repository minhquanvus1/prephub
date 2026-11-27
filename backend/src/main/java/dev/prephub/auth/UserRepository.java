package dev.prephub.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    /**
     * Spends one tutor credit if the user has one. A conditional UPDATE is atomic, so two requests at the same
     * moment can't both spend the last credit (no lost update, no lock held across the request).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update User u set u.tutorCredits = u.tutorCredits - 1 where u.id = :id and u.tutorCredits > 0")
    int spendTutorCredit(@Param("id") long userId);

    /** Extends Premium from today or from the current end date, whichever is later, and adds credits — in one statement. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            update users set
              premium_until = case when :days > 0 then greatest(coalesce(premium_until, now()), now()) + make_interval(days => :days) else premium_until end,
              tutor_credits = tutor_credits + :credits
            where id = :id""", nativeQuery = true)
    int grant(@Param("id") long userId, @Param("days") int premiumDays, @Param("credits") int tutorCredits);
}
