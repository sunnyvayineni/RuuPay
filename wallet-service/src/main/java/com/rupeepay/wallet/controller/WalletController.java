package com.rupeepay.wallet.controller;

import com.rupeepay.wallet.dto.*;
import com.rupeepay.wallet.model.Wallet;
import com.rupeepay.wallet.security.Caller;
import com.rupeepay.wallet.service.WalletService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/wallets")
@CrossOrigin(origins = "*")
public class WalletController {

    private final WalletService walletService;

    public WalletController(WalletService walletService) {
        this.walletService = walletService;
    }

    @PostMapping("/create")
    public ResponseEntity<?> createWallet(@Valid @RequestBody WalletCreateRequest request) {
        try {
            Wallet wallet = walletService.createWallet(request);
            return ResponseEntity.ok(wallet);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getWalletByUserId(@PathVariable Long userId, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwnOrBeAdmin(caller, userId);
        try {
            Wallet wallet = walletService.getWalletByUserId(userId);
            return ResponseEntity.ok(wallet);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{walletId}")
    public ResponseEntity<?> getWalletById(@PathVariable Long walletId, @AuthenticationPrincipal Jwt caller) {
        Wallet wallet;
        try {
            wallet = walletService.getWalletById(walletId);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
        Caller.mustOwnOrBeAdmin(caller, wallet.getUserId());
        return ResponseEntity.ok(wallet);
    }

    @PostMapping("/deposit")
    public ResponseEntity<?> deposit(@Valid @RequestBody DepositRequest request, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwn(caller, request.getUserId());
        try {
            Wallet wallet = walletService.deposit(request);
            return ResponseEntity.ok(wallet);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Deposit failed: " + e.getMessage()));
        }
    }

    @PostMapping("/withdraw")
    public ResponseEntity<?> withdraw(@Valid @RequestBody WithdrawRequest request, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwn(caller, request.getUserId());
        try {
            Wallet wallet = walletService.withdraw(request);
            return ResponseEntity.ok(wallet);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Withdrawal failed: " + e.getMessage()));
        }
    }

    @PostMapping("/bank-deposit")
    public ResponseEntity<?> bankDeposit(@Valid @RequestBody BankTransactionRequest request, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwn(caller, request.getUserId());
        try {
            BankTransactionResponse response = walletService.bankDeposit(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Bank transfer failed: " + e.getMessage()));
        }
    }

    @PostMapping("/bank-withdraw")
    public ResponseEntity<?> bankWithdraw(@Valid @RequestBody BankTransactionRequest request, @AuthenticationPrincipal Jwt caller) {
        Caller.mustOwn(caller, request.getUserId());
        try {
            BankTransactionResponse response = walletService.bankWithdraw(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Bank payout failed: " + e.getMessage()));
        }
    }

    @GetMapping("/all")
    public ResponseEntity<?> getAllWallets() {
        try {
            return ResponseEntity.ok(walletService.getAllWallets());
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{walletId}")
    public ResponseEntity<?> updateWallet(@PathVariable Long walletId, @RequestBody WalletUpdateRequest request) {
        try {
            Wallet updated = walletService.updateWallet(walletId, request);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Wallet update failed: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{walletId}")
    public ResponseEntity<?> deleteWallet(@PathVariable Long walletId) {
        try {
            walletService.deleteWallet(walletId);
            return ResponseEntity.ok(Map.of("message", "Wallet with ID " + walletId + " successfully deleted from database"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Wallet deletion failed: " + e.getMessage()));
        }
    }

    @PostMapping("/transfer-internal")
    public ResponseEntity<?> transferInternal(@Valid @RequestBody TransferInternalRequest request) {
        try {
            TransferResult result = walletService.transferInternal(request);
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Transfer execution failed: " + e.getMessage()));
        }
    }
}
