package com.rupeepay.transaction.repository;

import com.rupeepay.transaction.model.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    Optional<Transaction> findByIdempotencyKey(String idempotencyKey);

    Optional<Transaction> findByTransactionRef(String transactionRef);

    @Query("SELECT t FROM Transaction t WHERE t.senderUserId = :userId OR t.recipientUserId = :userId ORDER BY t.createdAt DESC")
    List<Transaction> findUserTransactions(@Param("userId") Long userId);

    List<Transaction> findTop50ByOrderByCreatedAtDesc();

    List<Transaction> findTop50ByStatusAndCreatedAtBeforeOrderById(String status, LocalDateTime before);
}
