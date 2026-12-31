package com.payvault.wallet.repository;

import com.payvault.wallet.model.LedgerEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LedgerRepository extends JpaRepository<LedgerEntry, Long> {

    List<LedgerEntry> findByWalletIdOrderByTimestampDesc(Long walletId);

    List<LedgerEntry> findByWalletIdOrderByTimestampAsc(Long walletId);

    void deleteByWalletId(Long walletId);

    List<LedgerEntry> findByTransactionRef(String transactionRef);

    List<LedgerEntry> findTop50ByOrderByTimestampDesc();

    Optional<LedgerEntry> findTopByWalletIdOrderByTimestampDesc(Long walletId);
}
