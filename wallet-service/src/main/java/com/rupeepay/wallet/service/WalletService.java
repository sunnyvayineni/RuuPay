package com.rupeepay.wallet.service;

import com.rupeepay.wallet.dto.*;
import com.rupeepay.wallet.live.WalletChange;
import com.rupeepay.wallet.model.LedgerEntry;
import com.rupeepay.wallet.model.Wallet;
import com.rupeepay.wallet.repository.LedgerRepository;
import com.rupeepay.wallet.repository.TransferOutcomeRepository;
import com.rupeepay.wallet.repository.WalletRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class WalletService {

    private static final Logger log = LoggerFactory.getLogger(WalletService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final BigDecimal WELCOME = new BigDecimal("25000.00");

    private final WalletRepository walletRepository;
    private final LedgerRepository ledgerRepository;
    private final LedgerHashService ledgerHashService;
    private final TransferOutcomeRepository outcomes;
    private final TransactionTemplate inOneTransaction;
    private final ApplicationEventPublisher events;

    public WalletService(WalletRepository walletRepository,
                         LedgerRepository ledgerRepository,
                         LedgerHashService ledgerHashService,
                         TransferOutcomeRepository outcomes,
                         TransactionTemplate inOneTransaction,
                         ApplicationEventPublisher events) {
        this.walletRepository = walletRepository;
        this.ledgerRepository = ledgerRepository;
        this.ledgerHashService = ledgerHashService;
        this.outcomes = outcomes;
        this.inOneTransaction = inOneTransaction;
        this.events = events;
    }

    @Transactional
    public Wallet createWallet(WalletCreateRequest request) {
        return walletRepository.findByUserId(request.getUserId())
                .orElseGet(() -> {
                    String accountNumber = generateAccountNumber();
                    BigDecimal initialBal = request.getInitialBalance() != null ? request.getInitialBalance() : BigDecimal.ZERO;
                    String currency = request.getCurrency() != null ? request.getCurrency() : "INR";

                    Wallet wallet = new Wallet(request.getUserId(), accountNumber, initialBal, currency, "ACTIVE");
                    Wallet savedWallet = walletRepository.save(wallet);

                    if (initialBal.compareTo(BigDecimal.ZERO) > 0) {
                        String entryId = "LED-" + newId();
                        String txRef = "INIT-" + newId();
                        String checksum = ledgerHashService.computeChecksum(entryId, savedWallet.getId(), txRef, "CREDIT",
                                initialBal, initialBal, "GENESIS");

                        LedgerEntry entry = new LedgerEntry(
                                entryId,
                                savedWallet.getId(),
                                txRef,
                                "CREDIT",
                                initialBal,
                                BigDecimal.ZERO,
                                initialBal,
                                "Initial welcome funding deposit",
                                checksum
                        );
                        record(wallet, entry);
                    }

                    log.info("Wallet created for user {} with account {}", request.getUserId(), accountNumber);
                    return savedWallet;
                });
    }

    public Wallet getWalletByUserId(Long userId) {
        return walletRepository.findByUserId(userId).orElseGet(() -> {
            try {
                return inOneTransaction.execute(status -> createWallet(new WalletCreateRequest(userId, "INR", WELCOME)));
            } catch (DataIntegrityViolationException e) { // another request created it first
                return walletRepository.findByUserId(userId).orElseThrow(() -> e);
            }
        });
    }

    /** Creates the wallet if wallet-service was down when this user registered. */
    private Wallet lockWalletOf(Long userId) {
        return walletRepository.findByUserIdForUpdate(userId)
                .orElseGet(() -> createWallet(new WalletCreateRequest(userId, "INR", WELCOME)));
    }

    /** True if this wallet already has the entry, so a repeated request does not count twice. */
    private boolean isRepeated(Wallet wallet, String reference, String type, BigDecimal amount) {
        LedgerEntry earlier = entryOf(ledgerRepository.findByTransactionRef(reference), wallet, type);
        if (earlier != null && earlier.getAmount().compareTo(amount) != 0) {
            throw new IllegalArgumentException("This request was already completed with another amount. Check your balance before trying again.");
        }
        return earlier != null;
    }

    public Wallet getWalletById(Long walletId) {
        return walletRepository.findById(walletId)
                .orElseThrow(() -> new IllegalArgumentException("Wallet not found with id: " + walletId));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Wallet deposit(DepositRequest request) {
        Wallet wallet = lockWalletOf(request.getUserId());

        if (!"ACTIVE".equalsIgnoreCase(wallet.getStatus())) {
            throw new IllegalStateException("Wallet status is " + wallet.getStatus() + " and cannot receive deposits");
        }
        if (request.getReference() != null && isRepeated(wallet, request.getReference(), "CREDIT", request.getAmount())) {
            return wallet;
        }

        BigDecimal before = wallet.getBalance();
        BigDecimal after = before.add(request.getAmount());
        wallet.setBalance(after);
        walletRepository.save(wallet);

        String entryId = "LED-" + newId();
        String txRef = request.getReference() != null ? request.getReference() : "DEP-" + newId();
        String prevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(wallet.getId())
                .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
        String checksum = ledgerHashService.computeChecksum(entryId, wallet.getId(), txRef, "CREDIT", request.getAmount(), after, prevHash);

        LedgerEntry entry = new LedgerEntry(
                entryId,
                wallet.getId(),
                txRef,
                "CREDIT",
                request.getAmount(),
                before,
                after,
                request.getDescription() != null ? request.getDescription() : "Standard balance deposit",
                checksum
        );
        record(wallet, entry);

        log.info("Deposited {} into wallet {}. New balance: {}", request.getAmount(), wallet.getAccountNumber(), after);
        return wallet;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Wallet withdraw(WithdrawRequest request) {
        Wallet wallet = lockWalletOf(request.getUserId());

        if (!"ACTIVE".equalsIgnoreCase(wallet.getStatus())) {
            throw new IllegalStateException("Wallet status is " + wallet.getStatus() + " and cannot process withdrawals");
        }
        if (request.getReference() != null && isRepeated(wallet, request.getReference(), "DEBIT", request.getAmount())) {
            return wallet;
        }

        if (wallet.getBalance().compareTo(request.getAmount()) < 0) {
            throw new IllegalArgumentException("Insufficient funds. Available: " + wallet.getBalance() + " " + wallet.getCurrency());
        }

        BigDecimal before = wallet.getBalance();
        BigDecimal after = before.subtract(request.getAmount());
        wallet.setBalance(after);
        walletRepository.save(wallet);

        String entryId = "LED-" + newId();
        String txRef = request.getReference() != null ? request.getReference() : "WTH-" + newId();
        String prevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(wallet.getId())
                .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
        String checksum = ledgerHashService.computeChecksum(entryId, wallet.getId(), txRef, "DEBIT", request.getAmount(), after, prevHash);

        LedgerEntry entry = new LedgerEntry(
                entryId,
                wallet.getId(),
                txRef,
                "DEBIT",
                request.getAmount(),
                before,
                after,
                request.getDescription() != null ? request.getDescription() : "Standard balance withdrawal",
                checksum
        );
        record(wallet, entry);

        log.info("Withdrew {} from wallet {}. New balance: {}", request.getAmount(), wallet.getAccountNumber(), after);
        return wallet;
    }

    /**
     * Real-Time Bank Rails Instant Deposit (UPI / IMPS / NEFT)
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BankTransactionResponse bankDeposit(BankTransactionRequest req) {
        Wallet wallet = lockWalletOf(req.getUserId());

        if (!"ACTIVE".equalsIgnoreCase(wallet.getStatus())) {
            throw new IllegalStateException("Wallet status is " + wallet.getStatus() + " and cannot be used");
        }

        BigDecimal before = wallet.getBalance();
        BigDecimal after = before.add(req.getAmount());
        wallet.setBalance(after);
        walletRepository.save(wallet);

        String utr = req.getUtr() != null && !req.getUtr().isEmpty() ? req.getUtr() : generateUtr();
        String mode = req.getPaymentMode() != null ? req.getPaymentMode().toUpperCase() : "IMPS";
        String bank = req.getBankName() != null ? req.getBankName() : "Linked Bank Account";

        String entryId = "LED-" + newId();
        String txRef = "BNK-LOAD-" + utr;
        String prevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(wallet.getId())
                .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
        String checksum = ledgerHashService.computeChecksum(entryId, wallet.getId(), txRef, "CREDIT", req.getAmount(), after, prevHash);

        LedgerEntry entry = new LedgerEntry(
                entryId,
                wallet.getId(),
                txRef,
                "CREDIT",
                req.getAmount(),
                before,
                after,
                "Real-time Bank Load (" + mode + " via " + bank + " | UTR: " + utr + ")",
                checksum
        );
        record(wallet, entry);

        log.info("Bank load of ₹{} via {} (UTR: {}) completed for user {}. New balance: {}", req.getAmount(), mode, utr, req.getUserId(), after);

        String maskedAcc = req.getAccountNumber() != null && req.getAccountNumber().length() > 4
                ? "••••" + req.getAccountNumber().substring(req.getAccountNumber().length() - 4) : "••••BANK";

        return new BankTransactionResponse(true, utr, "BANK_LOAD", req.getAmount(), after, bank, maskedAcc, mode, LocalDateTime.now(), "Instant funds transferred from bank successfully");
    }

    /**
     * Real-Time Bank Rails Instant Payout (Wallet to Bank Account)
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BankTransactionResponse bankWithdraw(BankTransactionRequest req) {
        Wallet wallet = lockWalletOf(req.getUserId());

        if (!"ACTIVE".equalsIgnoreCase(wallet.getStatus())) {
            throw new IllegalStateException("Wallet status is " + wallet.getStatus() + " and cannot be used");
        }

        if (wallet.getBalance().compareTo(req.getAmount()) < 0) {
            throw new IllegalArgumentException("Insufficient funds. Available: ₹" + wallet.getBalance() + ", Requested payout: ₹" + req.getAmount());
        }

        BigDecimal before = wallet.getBalance();
        BigDecimal after = before.subtract(req.getAmount());
        wallet.setBalance(after);
        walletRepository.save(wallet);

        String utr = req.getUtr() != null && !req.getUtr().isEmpty() ? req.getUtr() : generateUtr();
        String mode = req.getPaymentMode() != null ? req.getPaymentMode().toUpperCase() : "IMPS";
        String bank = req.getBankName() != null ? req.getBankName() : "Destination Bank Account";

        String entryId = "LED-" + newId();
        String txRef = "BNK-PAYOUT-" + utr;
        String prevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(wallet.getId())
                .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
        String checksum = ledgerHashService.computeChecksum(entryId, wallet.getId(), txRef, "DEBIT", req.getAmount(), after, prevHash);

        LedgerEntry entry = new LedgerEntry(
                entryId,
                wallet.getId(),
                txRef,
                "DEBIT",
                req.getAmount(),
                before,
                after,
                "Instant Bank Payout (" + mode + " to " + bank + " | UTR: " + utr + ")",
                checksum
        );
        record(wallet, entry);

        log.info("Bank payout of ₹{} via {} (UTR: {}) completed for user {}. New balance: {}", req.getAmount(), mode, utr, req.getUserId(), after);

        String maskedAcc = req.getAccountNumber() != null && req.getAccountNumber().length() > 4
                ? "••••" + req.getAccountNumber().substring(req.getAccountNumber().length() - 4) : "••••BANK";

        return new BankTransactionResponse(true, utr, "BANK_PAYOUT", req.getAmount(), after, bank, maskedAcc, mode, LocalDateTime.now(), "Instant payout dispatched to bank account via " + mode);
    }

    /**
     * Moves money between two wallets, once for each transaction reference. A refusal is final too: it is
     * saved, so a copy of the request that arrives late cannot pay after transaction-service was told no.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = TransferRefusedException.class)
    public TransferResult transferInternal(TransferInternalRequest request) {
        if (request.getSenderUserId().equals(request.getRecipientUserId())) {
            throw new IllegalArgumentException("Sender and recipient cannot be the same account");
        }

        if (outcomes.claim(request.getTransactionRef()) == 0) {
            String refusal = outcomes.findRefusal(request.getTransactionRef());
            if (refusal != null) {
                throw new TransferRefusedException(refusal);
            }
        }

        // Lock in consistent order (by user ID) to prevent database deadlocks
        Long firstUserId = Math.min(request.getSenderUserId(), request.getRecipientUserId());
        Long secondUserId = Math.max(request.getSenderUserId(), request.getRecipientUserId());

        Wallet firstLocked = lockWalletOf(firstUserId);
        Wallet secondLocked = lockWalletOf(secondUserId);

        Wallet senderWallet = request.getSenderUserId().equals(firstUserId) ? firstLocked : secondLocked;
        Wallet recipientWallet = request.getRecipientUserId().equals(firstUserId) ? firstLocked : secondLocked;

        // A repeated request finds the entries of the first one
        List<LedgerEntry> earlier = ledgerRepository.findByTransactionRef(request.getTransactionRef());
        LedgerEntry debit = entryOf(earlier, senderWallet, "DEBIT");
        LedgerEntry credit = entryOf(earlier, recipientWallet, "CREDIT");
        if (debit != null && credit != null) {
            log.info("Transfer {} was already paid", request.getTransactionRef());
            return new TransferResult(true, request.getTransactionRef(), senderWallet.getId(), recipientWallet.getId(),
                    debit.getAmount(), debit.getBalanceAfter(), debit.getEntryId(), credit.getEntryId(),
                    debit.getTimestamp(), "Transfer was already executed");
        }

        if (!"ACTIVE".equalsIgnoreCase(senderWallet.getStatus())) {
            throw refuse(request, "Sender wallet is " + senderWallet.getStatus());
        }
        if (!"ACTIVE".equalsIgnoreCase(recipientWallet.getStatus())) {
            throw refuse(request, "Recipient wallet is " + recipientWallet.getStatus());
        }

        // Strict balance check to prevent overdraft / negative balances
        if (senderWallet.getBalance().compareTo(request.getAmount()) < 0) {
            throw refuse(request, "Insufficient funds. Sender balance: ₹"
                    + senderWallet.getBalance() + ", Requested transfer: ₹" + request.getAmount());
        }

        // 1. Debit Sender
        BigDecimal senderBefore = senderWallet.getBalance();
        BigDecimal senderAfter = senderBefore.subtract(request.getAmount());
        senderWallet.setBalance(senderAfter);
        walletRepository.save(senderWallet);

        String debitEntryId = "LED-" + newId();
        String senderPrevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(senderWallet.getId())
                .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
        String debitChecksum = ledgerHashService.computeChecksum(debitEntryId, senderWallet.getId(),
                request.getTransactionRef(), "DEBIT", request.getAmount(), senderAfter, senderPrevHash);

        LedgerEntry debitLedger = new LedgerEntry(
                debitEntryId,
                senderWallet.getId(),
                request.getTransactionRef(),
                "DEBIT",
                request.getAmount(),
                senderBefore,
                senderAfter,
                "P2P Transfer to Account " + recipientWallet.getAccountNumber() + ": " + (request.getDescription() != null ? request.getDescription() : "Payment"),
                debitChecksum
        );
        record(senderWallet, debitLedger);

        // 2. Credit Recipient
        BigDecimal recipientBefore = recipientWallet.getBalance();
        BigDecimal recipientAfter = recipientBefore.add(request.getAmount());
        recipientWallet.setBalance(recipientAfter);
        walletRepository.save(recipientWallet);

        String creditEntryId = "LED-" + newId();
        String recipientPrevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(recipientWallet.getId())
                .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
        String creditChecksum = ledgerHashService.computeChecksum(creditEntryId, recipientWallet.getId(),
                request.getTransactionRef(), "CREDIT", request.getAmount(), recipientAfter, recipientPrevHash);

        LedgerEntry creditLedger = new LedgerEntry(
                creditEntryId,
                recipientWallet.getId(),
                request.getTransactionRef(),
                "CREDIT",
                request.getAmount(),
                recipientBefore,
                recipientAfter,
                "P2P Transfer from Account " + senderWallet.getAccountNumber() + ": " + (request.getDescription() != null ? request.getDescription() : "Payment"),
                creditChecksum
        );
        record(recipientWallet, creditLedger);

        log.info("P2P transfer {} completed: ₹{} debited from {} (new bal: {}), credited to {} (new bal: {})",
                request.getTransactionRef(), request.getAmount(), senderWallet.getAccountNumber(),
                senderAfter, recipientWallet.getAccountNumber(), recipientAfter);

        return new TransferResult(
                true,
                request.getTransactionRef(),
                senderWallet.getId(),
                recipientWallet.getId(),
                request.getAmount(),
                senderAfter,
                debitEntryId,
                creditEntryId,
                LocalDateTime.now(),
                "Transfer executed successfully"
        );
    }

    /** Saves the entry, and tells the owner's open pages once it is committed. */
    private void record(Wallet wallet, LedgerEntry entry) {
        ledgerRepository.save(entry);
        events.publishEvent(new WalletChange(wallet.getUserId(), entry.getEntryType(), entry.getAmount(),
                entry.getBalanceAfter(), entry.getTransactionRef(), entry.getDescription()));
    }

    private TransferRefusedException refuse(TransferInternalRequest request, String reason) {
        outcomes.refuse(request.getTransactionRef(), reason);
        return new TransferRefusedException(reason);
    }

    private static LedgerEntry entryOf(List<LedgerEntry> entries, Wallet wallet, String type) {
        return entries.stream()
                .filter(e -> e.getWalletId().equals(wallet.getId()) && e.getEntryType().equals(type))
                .findFirst().orElse(null);
    }

    private static String newId() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase();
    }

    public long countLedgerEntries() {
        return ledgerRepository.count();
    }

    public List<LedgerEntry> getLedgerForWallet(Long walletId) {
        return ledgerRepository.findByWalletIdOrderByIdDesc(walletId);
    }

    public List<LedgerEntry> getAllRecentLedgerEntries() {
        return ledgerRepository.findTop50ByOrderByIdDesc();
    }

    public List<Wallet> getAllWallets() {
        return walletRepository.findAll();
    }

    @Transactional
    public Wallet updateWallet(Long walletId, WalletUpdateRequest req) {
        Wallet wallet = walletRepository.findById(walletId)
                .orElseThrow(() -> new IllegalArgumentException("Wallet not found with id: " + walletId));

        if (req.getBalance() != null) {
            BigDecimal before = wallet.getBalance();
            BigDecimal after = req.getBalance();
            wallet.setBalance(after);

            // Record ledger adjustment
            String entryId = "LED-" + newId();
            String txRef = "ADJ-" + newId();
            String prevHash = ledgerRepository.findTopByWalletIdOrderByIdDesc(wallet.getId())
                    .map(LedgerEntry::getChecksumHash).orElse("GENESIS");
            String type = after.compareTo(before) >= 0 ? "CREDIT" : "DEBIT";
            BigDecimal diff = after.subtract(before).abs();
            String checksum = ledgerHashService.computeChecksum(entryId, wallet.getId(), txRef, type, diff, after, prevHash);

            LedgerEntry entry = new LedgerEntry(
                    entryId,
                    wallet.getId(),
                    txRef,
                    type,
                    diff,
                    before,
                    after,
                    "Manual Admin Balance Adjustment to ₹" + after,
                    checksum
            );
            record(wallet, entry);
        }

        if (req.getCurrency() != null && !req.getCurrency().isBlank()) {
            wallet.setCurrency(req.getCurrency().trim().toUpperCase());
        }

        if (req.getStatus() != null && !req.getStatus().isBlank()) {
            wallet.setStatus(req.getStatus().trim().toUpperCase());
        }

        Wallet updated = walletRepository.save(wallet);
        log.info("Updated wallet {} in rupeepay_wallet_db: new bal={}, status={}", walletId, updated.getBalance(), updated.getStatus());
        return updated;
    }

    @Transactional
    public void deleteWallet(Long walletId) {
        Wallet wallet = walletRepository.findById(walletId)
                .orElseThrow(() -> new IllegalArgumentException("Wallet not found with id: " + walletId));
        ledgerRepository.deleteByWalletId(walletId);
        walletRepository.delete(wallet);
        log.info("Deleted wallet {} and associated ledger entries from rupeepay_wallet_db", walletId);
    }

    public Map<String, Object> verifyLedgerIntegrity(Long walletId) {
        Wallet wallet = walletRepository.findById(walletId)
                .orElseThrow(() -> new IllegalArgumentException("Wallet not found with id: " + walletId));
        List<LedgerEntry> entries = ledgerRepository.findByWalletIdOrderByIdAsc(walletId);
        if (entries.isEmpty()) {
            return Map.of(
                    "walletId", walletId,
                    "accountNumber", wallet.getAccountNumber(),
                    "verified", true,
                    "entryCount", 0,
                    "message", "Genesis empty ledger. Integrity intact."
            );
        }

        String expectedPrevHash = "GENESIS";
        for (LedgerEntry e : entries) {
            String calculated = ledgerHashService.computeChecksum(
                    e.getEntryId(),
                    e.getWalletId(),
                    e.getTransactionRef(),
                    e.getEntryType(),
                    e.getAmount(),
                    e.getBalanceAfter(),
                    expectedPrevHash
            );
            if (!calculated.equalsIgnoreCase(e.getChecksumHash())) {
                log.warn("Ledger integrity failure at entry {}: computed={}, stored={}", e.getEntryId(), calculated, e.getChecksumHash());
                return Map.of(
                        "walletId", walletId,
                        "accountNumber", wallet.getAccountNumber(),
                        "verified", false,
                        "corruptedEntryId", e.getEntryId(),
                        "expectedChecksum", calculated,
                        "actualChecksum", e.getChecksumHash(),
                        "status", "CORRUPTED"
                );
            }
            expectedPrevHash = e.getChecksumHash();
        }

        BigDecimal ledgerBalance = entries.get(entries.size() - 1).getBalanceAfter();
        if (wallet.getBalance().compareTo(ledgerBalance) != 0) {
            return Map.of(
                    "walletId", walletId,
                    "accountNumber", wallet.getAccountNumber(),
                    "verified", false,
                    "ledgerBalance", ledgerBalance,
                    "walletBalance", wallet.getBalance(),
                    "status", "BALANCE_MISMATCH"
            );
        }

        return Map.of(
                "walletId", walletId,
                "accountNumber", wallet.getAccountNumber(),
                "verified", true,
                "entryCount", entries.size(),
                "chainHeadHash", expectedPrevHash,
                "status", "CRYPTOGRAPHICALLY_VERIFIED"
        );
    }

    private String generateAccountNumber() {
        long num = 10000000L + (long)(RANDOM.nextDouble() * 89999999L);
        return "RP-WAL-" + num;
    }

    private String generateUtr() {
        long timestampPart = System.currentTimeMillis() % 100000000L;
        int randomPart = 1000 + RANDOM.nextInt(9000);
        return "UTR" + timestampPart + randomPart;
    }
}
