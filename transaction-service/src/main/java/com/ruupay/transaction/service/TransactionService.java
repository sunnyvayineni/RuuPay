package com.ruupay.transaction.service;

import com.ruupay.transaction.client.UserClient;
import com.ruupay.transaction.client.WalletClient;
import com.ruupay.transaction.dto.*;
import com.ruupay.transaction.model.Transaction;
import com.ruupay.transaction.repository.TransactionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class TransactionService {

    private static final Logger log = LoggerFactory.getLogger(TransactionService.class);

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int ATTEMPTS = 3;

    @Value("${ruupay.settle-after-seconds:60}")
    private long settleAfterSeconds;

    private final TransactionRepository transactionRepository;
    private final UserClient userClient;
    private final WalletClient walletClient;

    public TransactionService(TransactionRepository transactionRepository,
                              UserClient userClient,
                              WalletClient walletClient) {
        this.transactionRepository = transactionRepository;
        this.userClient = userClient;
        this.walletClient = walletClient;
    }

    /**
     * Pays someone. The payment is saved before any money moves, so a crash or a lost
     * connection leaves a PENDING record that {@link #settlePending} finishes later.
     */
    public TransactionResponse processTransfer(TransferRequest request) {
        String key = request.getIdempotencyKey() == null || request.getIdempotencyKey().isBlank()
                ? null : request.getIdempotencyKey().trim();

        // 1. The same key again means the same payment again: answer, but do not pay twice
        if (key != null) {
            Optional<Transaction> existing = transactionRepository.findByIdempotencyKey(key);
            if (existing.isPresent()) {
                return repeated(existing.get(), request);
            }
        }

        // 2. Find both people
        UserProfileDto sender;
        UserProfileDto recipient;
        try {
            sender = findById(request.getSenderUserId());
            recipient = findRecipient(request);
        } catch (FeignException e) {
            log.error("user-service did not answer: {}", e.getMessage());
            throw new IllegalStateException("The payment could not start and no money was moved. Please try again.");
        }
        if (sender == null) {
            throw new IllegalArgumentException("Sender account not found");
        }
        if (recipient == null) {
            throw new IllegalArgumentException("Recipient not found. Use their exact username or email.");
        }
        if (sender.getId().equals(recipient.getId())) {
            throw new IllegalArgumentException("Sender and recipient cannot be the same account");
        }
        checkPin(sender.getId(), request.getPin());

        // 3. Save the payment as PENDING
        Transaction tx = new Transaction();
        tx.setTransactionRef("TXN-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase());
        tx.setIdempotencyKey(key);
        tx.setSenderUserId(sender.getId());
        tx.setSenderUsername(sender.getUsername());
        tx.setSenderName(sender.getFullName());
        tx.setRecipientUserId(recipient.getId());
        tx.setRecipientUsername(recipient.getUsername());
        tx.setRecipientName(recipient.getFullName());
        tx.setAmount(request.getAmount());
        tx.setCurrency("INR");
        tx.setStatus("PENDING");
        tx.setDescription(request.getDescription());
        try {
            tx = transactionRepository.save(tx);
        } catch (DataIntegrityViolationException e) { // the same key arrived twice at the same moment
            return repeated(transactionRepository.findByIdempotencyKey(key).orElseThrow(() -> e), request);
        }

        // 4. Move the money
        return mapToResponse(settle(tx));
    }

    /**
     * Asks wallet-service to move the money. Repeating this is safe, because
     * wallet-service gives each transaction reference one final answer.
     */
    private Transaction settle(Transaction tx) {
        TransferInternalRequest order = new TransferInternalRequest(tx.getSenderUserId(), tx.getRecipientUserId(),
                tx.getAmount(), tx.getTransactionRef(), tx.getDescription());

        for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
            try {
                TransferResult result = walletClient.transferInternal(order);
                tx.setStatus("COMPLETED");
                tx.setSenderDebitLedgerId(result.getSenderDebitLedgerId());
                tx.setRecipientCreditLedgerId(result.getRecipientCreditLedgerId());
                tx.setCompletedAt(LocalDateTime.now());
                log.info("Transaction {} completed", tx.getTransactionRef());
                return transactionRepository.save(tx);
            } catch (FeignException.BadRequest e) { // a clear no: nothing was moved
                tx.setStatus("FAILED");
                tx.setFailureReason(reasonIn(e));
                tx.setCompletedAt(LocalDateTime.now());
                log.warn("Transaction {} refused: {}", tx.getTransactionRef(), tx.getFailureReason());
                return transactionRepository.save(tx);
            } catch (FeignException e) { // no clear answer: the money may or may not have moved
                log.warn("Transaction {}, attempt {}: wallet-service did not answer ({})",
                        tx.getTransactionRef(), attempt, e.getMessage());
            }
        }
        return tx; // still PENDING
    }

    /** Finishes payments that got no clear answer from wallet-service. */
    @Scheduled(fixedDelayString = "${ruupay.settle-every-ms:10000}")
    public void settlePending() {
        // Younger ones may still be in processTransfer
        LocalDateTime before = LocalDateTime.now().minusSeconds(settleAfterSeconds);
        for (Transaction tx : transactionRepository.findTop50ByStatusAndCreatedAtBeforeOrderById("PENDING", before)) {
            try {
                settle(tx);
            } catch (RuntimeException e) { // one broken payment must not hold up the others
                log.error("Transaction {} could not be settled", tx.getTransactionRef(), e);
            }
        }
    }

    private TransactionResponse repeated(Transaction existing, TransferRequest request) {
        if (!existing.getSenderUserId().equals(request.getSenderUserId())
                || existing.getAmount().compareTo(request.getAmount()) != 0) {
            throw new IllegalArgumentException("This idempotency key was already used for another payment");
        }
        log.info("Repeated request for transaction {}", existing.getTransactionRef());
        return mapToResponse(existing);
    }

    private static String reasonIn(FeignException e) {
        try {
            String reason = JSON.readTree(e.contentUTF8()).path("error").asText();
            if (reason.contains("Insufficient funds")) {
                return "Insufficient funds in sender wallet";
            }
            return reason.isBlank() ? "The wallet refused this payment" : reason;
        } catch (JsonProcessingException notJson) {
            return "The wallet refused this payment";
        }
    }

    private UserProfileDto findById(Long userId) {
        try {
            return userClient.getUserById(userId);
        } catch (FeignException.NotFound e) {
            return null;
        }
    }

    private void checkPin(Long userId, String pin) {
        if (pin == null || pin.isBlank()) {
            throw new IllegalArgumentException("Enter your payment PIN");
        }
        try {
            userClient.checkPaymentPin(userId, Map.of("pin", pin));
        } catch (FeignException.BadRequest | FeignException.TooManyRequests e) {
            throw new IllegalArgumentException(reasonIn(e));
        } catch (FeignException e) {
            log.error("user-service did not answer: {}", e.getMessage());
            throw new IllegalStateException("The payment could not start and no money was moved. Please try again.");
        }
    }

    private UserProfileDto findRecipient(TransferRequest request) {
        return findPerson(request.getRecipientUserId(), request.getRecipientIdentifier());
    }

    /** Only exact matches: money must never go to a similar name. */
    UserProfileDto findPerson(Long userId, String text) {
        if (userId != null) {
            return findById(userId);
        }
        String identifier = text == null ? "" : text.trim();
        if (identifier.isEmpty()) {
            return null;
        }
        List<UserProfileDto> matches = userClient.findUsers(identifier);
        if (matches.size() > 1) {
            throw new IllegalArgumentException("Several people use this username. Use the recipient's email.");
        }
        return matches.isEmpty() ? null : matches.get(0);
    }

    public long countTransactions() {
        return transactionRepository.count();
    }

    public List<TransactionResponse> getUserTransactions(Long userId) {
        return transactionRepository.findUserTransactions(userId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public TransactionResponse getTransactionByRef(String txRef) {
        Transaction tx = transactionRepository.findByTransactionRef(txRef)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found with ref: " + txRef));
        return mapToResponse(tx);
    }

    public List<TransactionResponse> getAllRecentTransactions() {
        return transactionRepository.findTop50ByOrderByCreatedAtDesc().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public TransactionResponse updateTransaction(String txRef, TransactionUpdateRequest req) {
        Transaction tx = transactionRepository.findByTransactionRef(txRef)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found with ref: " + txRef));

        if (req.getDescription() != null && !req.getDescription().isBlank()) {
            tx.setDescription(req.getDescription().trim());
        }
        if (req.getStatus() != null && !req.getStatus().isBlank()) {
            tx.setStatus(req.getStatus().trim().toUpperCase());
        }

        Transaction saved = transactionRepository.save(tx);
        log.info("Updated transaction {} in ruupay_transaction_db: status={}", txRef, saved.getStatus());
        return mapToResponse(saved);
    }

    @Transactional
    public void deleteTransaction(String txRef) {
        Transaction tx = transactionRepository.findByTransactionRef(txRef)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found with ref: " + txRef));
        transactionRepository.delete(tx);
        log.info("Deleted transaction {} from ruupay_transaction_db", txRef);
    }

    private TransactionResponse mapToResponse(Transaction tx) {
        TransactionResponse res = new TransactionResponse();
        res.setId(tx.getId());
        res.setTransactionRef(tx.getTransactionRef());
        res.setIdempotencyKey(tx.getIdempotencyKey());
        res.setSenderUserId(tx.getSenderUserId());
        res.setSenderUsername(tx.getSenderUsername());
        res.setSenderName(tx.getSenderName());
        res.setRecipientUserId(tx.getRecipientUserId());
        res.setRecipientUsername(tx.getRecipientUsername());
        res.setRecipientName(tx.getRecipientName());
        res.setAmount(tx.getAmount());
        res.setCurrency(tx.getCurrency());
        res.setStatus(tx.getStatus());
        res.setDescription(tx.getDescription());
        res.setFailureReason(tx.getFailureReason());
        res.setSenderDebitLedgerId(tx.getSenderDebitLedgerId());
        res.setRecipientCreditLedgerId(tx.getRecipientCreditLedgerId());
        res.setCreatedAt(tx.getCreatedAt());
        res.setCompletedAt(tx.getCompletedAt());
        return res;
    }
}
