package com.payvault.wallet.repository;

import com.payvault.wallet.model.TransferOutcome;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface TransferOutcomeRepository extends Repository<TransferOutcome, String> {

    /**
     * Returns 1 for the first request with this reference. Another one at the same moment waits here
     * until the first is finished, and then gets 0.
     */
    @Modifying
    @Query(value = "INSERT INTO transfer_outcomes (transaction_ref) VALUES (:ref) ON CONFLICT DO NOTHING", nativeQuery = true)
    int claim(@Param("ref") String ref);

    @Query("SELECT o.refusal FROM TransferOutcome o WHERE o.transactionRef = :ref")
    String findRefusal(@Param("ref") String ref);

    @Modifying
    @Query("UPDATE TransferOutcome o SET o.refusal = :reason WHERE o.transactionRef = :ref")
    void refuse(@Param("ref") String ref, @Param("reason") String reason);
}
