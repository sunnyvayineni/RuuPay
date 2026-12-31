package com.payvault.transaction.service;

import com.payvault.transaction.client.UserClient;
import com.payvault.transaction.client.WalletClient;
import com.payvault.transaction.dto.*;
import com.payvault.transaction.model.Transaction;
import com.payvault.transaction.repository.TransactionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class TransactionService {

    private static final Logger log = LoggerFactory.getLogger(TransactionService.class);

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

    @Transactional
    public TransactionResponse processTransfer(TransferRequest request) {
        // 1. Idempotency Check
        if (request.getIdempotencyKey() != null && !request.getIdempotencyKey().isBlank()) {
            Optional<Transaction> existing = transactionRepository.findByIdempotencyKey(request.getIdempotencyKey().trim());
            if (existing.isPresent()) {
                log.info("Idempotent request matched existing transaction: {}", existing.get().getTransactionRef());
                return mapToResponse(existing.get());
            }
        }

        // 2. Resolve Sender
        UserProfileDto sender;
        try {
            sender = userClient.getUserById(request.getSenderUserId());
        } catch (Exception e) {
            log.error("Failed to resolve sender {}: {}", request.getSenderUserId(), e.getMessage(), e);
            throw new IllegalArgumentException("Unable to resolve sender with ID: " + request.getSenderUserId() + " (" + e.getMessage() + ")");
        }

        // 3. Resolve Recipient
        UserProfileDto recipient = resolveRecipient(request);
        if (recipient == null) {
            throw new IllegalArgumentException("Recipient could not be found with identifier: "
                    + (request.getRecipientIdentifier() != null ? request.getRecipientIdentifier() : request.getRecipientUserId()));
        }

        if (sender.getId().equals(recipient.getId())) {
            throw new IllegalArgumentException("Sender and recipient cannot be the same account");
        }

        // 4. Create Pending Transaction Record
        String txRef = "TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Transaction tx = new Transaction();
        tx.setTransactionRef(txRef);
        tx.setIdempotencyKey(request.getIdempotencyKey() != null ? request.getIdempotencyKey().trim() : null);
        tx.setSenderUserId(sender.getId());
        tx.setSenderUsername(sender.getUsername());
        tx.setRecipientUserId(recipient.getId());
        tx.setRecipientUsername(recipient.getUsername());
        tx.setAmount(request.getAmount());
        tx.setCurrency("INR");
        tx.setStatus("PENDING");
        tx.setDescription(request.getDescription() != null ? request.getDescription() : "P2P transfer");
        Transaction savedTx = transactionRepository.save(tx);

        // 5. Orchestrate Atomic Wallet Debit/Credit & Ledger Entry
        try {
            TransferInternalRequest internalReq = new TransferInternalRequest(
                    sender.getId(),
                    recipient.getId(),
                    request.getAmount(),
                    txRef,
                    request.getDescription()
            );

            TransferResult result = walletClient.transferInternal(internalReq);
            if (result != null && result.isSuccess()) {
                savedTx.setStatus("COMPLETED");
                savedTx.setSenderDebitLedgerId(result.getSenderDebitLedgerId());
                savedTx.setRecipientCreditLedgerId(result.getRecipientCreditLedgerId());
                savedTx.setCompletedAt(LocalDateTime.now());
                log.info("Transaction {} completed successfully", txRef);
            } else {
                savedTx.setStatus("FAILED");
                savedTx.setFailureReason(result != null ? result.getMessage() : "Unknown wallet failure");
                savedTx.setCompletedAt(LocalDateTime.now());
                log.warn("Transaction {} failed in wallet: {}", txRef, savedTx.getFailureReason());
            }
        } catch (Exception e) {
            savedTx.setStatus("FAILED");
            String errorMsg = e.getMessage();
            if (errorMsg != null && errorMsg.contains("Insufficient funds")) {
                savedTx.setFailureReason("Insufficient funds in sender wallet");
            } else {
                savedTx.setFailureReason("Transfer execution error: " + errorMsg);
            }
            savedTx.setCompletedAt(LocalDateTime.now());
            transactionRepository.save(savedTx);
            throw new IllegalArgumentException(savedTx.getFailureReason());
        }

        Transaction finalTx = transactionRepository.save(savedTx);
        return mapToResponse(finalTx);
    }

    private UserProfileDto resolveRecipient(TransferRequest req) {
        if (req.getRecipientUserId() != null) {
            try {
                return userClient.getUserById(req.getRecipientUserId());
            } catch (Exception ignored) {}
        }

        if (req.getRecipientIdentifier() != null && !req.getRecipientIdentifier().isBlank()) {
            String identifier = req.getRecipientIdentifier().trim();
            // Check if numeric user ID
            if (identifier.matches("^\\d+$")) {
                try {
                    UserProfileDto u = userClient.getUserById(Long.parseLong(identifier));
                    if (u != null) return u;
                } catch (Exception ignored) {}
            }

            try {
                List<UserProfileDto> matches = userClient.lookupUsers(identifier);
                if (matches != null && !matches.isEmpty()) {
                    // Exact match check first
                    for (UserProfileDto u : matches) {
                        if (u.getUsername().equalsIgnoreCase(identifier) || u.getEmail().equalsIgnoreCase(identifier)) {
                            return u;
                        }
                    }
                    return matches.get(0);
                }
            } catch (Exception e) {
                log.warn("Error looking up recipient by identifier '{}': {}", identifier, e.getMessage());
            }
        }

        return null;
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
        log.info("Updated transaction {} in payvault_transaction_db: status={}", txRef, saved.getStatus());
        return mapToResponse(saved);
    }

    @Transactional
    public void deleteTransaction(String txRef) {
        Transaction tx = transactionRepository.findByTransactionRef(txRef)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found with ref: " + txRef));
        transactionRepository.delete(tx);
        log.info("Deleted transaction {} from payvault_transaction_db", txRef);
    }

    private TransactionResponse mapToResponse(Transaction tx) {
        TransactionResponse res = new TransactionResponse();
        res.setId(tx.getId());
        res.setTransactionRef(tx.getTransactionRef());
        res.setIdempotencyKey(tx.getIdempotencyKey());
        res.setSenderUserId(tx.getSenderUserId());
        res.setSenderUsername(tx.getSenderUsername());
        res.setRecipientUserId(tx.getRecipientUserId());
        res.setRecipientUsername(tx.getRecipientUsername());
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
