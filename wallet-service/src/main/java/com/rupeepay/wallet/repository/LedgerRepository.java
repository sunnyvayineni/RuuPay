package com.rupeepay.wallet.repository;

import com.rupeepay.wallet.model.LedgerEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LedgerRepository extends JpaRepository<LedgerEntry, Long> {

    List<LedgerEntry> findByWalletIdOrderByIdDesc(Long walletId);

    List<LedgerEntry> findByWalletIdOrderByIdAsc(Long walletId);

    void deleteByWalletId(Long walletId);

    List<LedgerEntry> findByTransactionRef(String transactionRef);

    List<LedgerEntry> findTop50ByOrderByIdDesc();

    Optional<LedgerEntry> findTopByWalletIdOrderByIdDesc(Long walletId);
}
