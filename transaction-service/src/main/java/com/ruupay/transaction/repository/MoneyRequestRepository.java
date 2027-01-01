package com.ruupay.transaction.repository;

import com.ruupay.transaction.model.MoneyRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface MoneyRequestRepository extends JpaRepository<MoneyRequest, Long> {

    List<MoneyRequest> findTop50ByRequesterIdOrPayerIdOrderByIdDesc(Long requesterId, Long payerId);

    long countByRequesterIdAndPayerIdAndStatus(Long requesterId, Long payerId, String status);

    List<MoneyRequest> findByStatus(String status);

    /** Returns 0 if the request no longer has one of the expected states. */
    @Transactional
    @Modifying
    @Query("UPDATE MoneyRequest r SET r.status = :to, r.changedAt = :now WHERE r.id = :id AND r.status IN :from")
    int move(@Param("id") Long id, @Param("from") Collection<String> from, @Param("to") String to, @Param("now") LocalDateTime now);

    /** The payment of this attempt was refused: the request can be paid with a new one. */
    @Transactional
    @Modifying
    @Query("UPDATE MoneyRequest r SET r.status = 'OPEN', r.attempt = r.attempt + 1 WHERE r.id = :id AND r.status = 'PAYING' AND r.attempt = :attempt")
    int reopen(@Param("id") Long id, @Param("attempt") int attempt);
}
