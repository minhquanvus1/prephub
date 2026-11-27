package dev.prephub.attempt;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface AttemptRepository extends JpaRepository<Attempt, Long> {

    /** Row lock so two concurrent submits (or a submit racing the expiry job) grade only once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Attempt a where a.id = :id")
    Optional<Attempt> findByIdForUpdate(@Param("id") long id);

    Page<Attempt> findByUserIdOrderByStartedAtDesc(long userId, Pageable pageable);

    Page<Attempt> findByUserIdAndExamIdOrderByStartedAtDesc(long userId, long examId, Pageable pageable);

    @Query("select a.id from Attempt a where a.status = :status and a.expiresAt < :cutoff order by a.expiresAt")
    List<Long> findIdsByStatusAndExpiresAtBefore(@Param("status") Attempt.Status status, @Param("cutoff") Instant cutoff, Pageable pageable);

    @Query("""
            select a from Attempt a join fetch a.exam
            where a.userId = :userId and a.status <> :open
            order by a.submittedAt desc
            """)
    List<Attempt> findFinishedForStats(@Param("userId") long userId, @Param("open") Attempt.Status open, Pageable pageable);
}
