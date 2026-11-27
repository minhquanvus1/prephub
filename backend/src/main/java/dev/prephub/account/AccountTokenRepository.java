package dev.prephub.account;

import dev.prephub.account.AccountToken.Purpose;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

public interface AccountTokenRepository extends JpaRepository<AccountToken, String> {

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update AccountToken t set t.usedAt = :now where t.userId = :userId and t.purpose = :purpose and t.usedAt is null")
    int invalidateAll(@Param("userId") long userId, @Param("purpose") Purpose purpose, @Param("now") Instant now);

    /**
     * Marks the token used only if it is still unused and unexpired. A single conditional UPDATE is atomic in Postgres,
     * so two clicks on the same link (or two requests racing) can never both succeed.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update AccountToken t set t.usedAt = :now
            where t.tokenHash = :hash and t.purpose = :purpose and t.usedAt is null and t.expiresAt > :now""")
    int consume(@Param("hash") String hash, @Param("purpose") Purpose purpose, @Param("now") Instant now);

    long countByUserIdAndPurposeAndCreatedAtAfter(long userId, Purpose purpose, Instant after);

    @Modifying
    @Query("delete from AccountToken t where t.expiresAt < :before")
    int deleteExpiredBefore(@Param("before") Instant before);
}
