package com.ruupay.transaction.controller;

import com.ruupay.transaction.dto.TransactionResponse;
import com.ruupay.transaction.dto.TransferRequest;
import com.ruupay.transaction.security.Caller;
import com.ruupay.transaction.service.TransactionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/transactions")
@CrossOrigin(origins = "*")
public class TransactionController {

    private final TransactionService transactionService;

    public TransactionController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @PostMapping("/transfer")
    public ResponseEntity<?> transfer(@Valid @RequestBody TransferRequest request, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwn(caller, request.getSenderUserId());
        try {
            return answer(transactionService.processTransfer(request));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(503).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Transaction processing error: " + e.getMessage()));
        }
    }

    static ResponseEntity<?> answer(TransactionResponse response) {
        return switch (response.getStatus()) {
            case "FAILED" -> ResponseEntity.badRequest().body(Map.of("error", response.getFailureReason(),
                    "status", "FAILED", "transactionRef", response.getTransactionRef()));
            case "PENDING" -> ResponseEntity.accepted().body(response);
            default -> ResponseEntity.ok(response);
        };
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getUserTransactions(@PathVariable Long userId, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwnOrBeAdmin(caller, userId);
        try {
            List<TransactionResponse> list = transactionService.getUserTransactions(userId);
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{ref}")
    public ResponseEntity<?> getTransactionByRef(@PathVariable String ref, @AuthenticationPrincipal Jwt caller) {
        try {
            TransactionResponse res = transactionService.getTransactionByRef(ref);
            if (!Caller.isAdmin(caller) && !Caller.owns(caller, res.getSenderUserId())
                    && !Caller.owns(caller, res.getRecipientUserId())) {
                throw new IllegalArgumentException("Transaction not found with ref: " + ref);
            }
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/count")
    public Map<String, Long> countTransactions() {
        return Map.of("count", transactionService.countTransactions());
    }

    @GetMapping("/all")
    public ResponseEntity<?> getAllRecentTransactions() {
        try {
            List<TransactionResponse> list = transactionService.getAllRecentTransactions();
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{ref}")
    public ResponseEntity<?> updateTransaction(@PathVariable String ref, @RequestBody com.ruupay.transaction.dto.TransactionUpdateRequest request) {
        try {
            TransactionResponse response = transactionService.updateTransaction(ref, request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Transaction update failed: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{ref}")
    public ResponseEntity<?> deleteTransaction(@PathVariable String ref) {
        try {
            transactionService.deleteTransaction(ref);
            return ResponseEntity.ok(Map.of("message", "Transaction " + ref + " successfully deleted from database"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Transaction deletion failed: " + e.getMessage()));
        }
    }
}
