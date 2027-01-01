package com.rupeepay.wallet.controller;

import com.rupeepay.wallet.model.LedgerEntry;
import com.rupeepay.wallet.security.Caller;
import com.rupeepay.wallet.service.WalletService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ledger")
@CrossOrigin(origins = "*")
public class LedgerController {

    private final WalletService walletService;

    public LedgerController(WalletService walletService) {
        this.walletService = walletService;
    }

    @GetMapping("/wallet/{walletId}")
    public ResponseEntity<?> getLedgerForWallet(@PathVariable Long walletId, @AuthenticationPrincipal Jwt caller) {
        checkOwner(caller, walletId);
        try {
            List<LedgerEntry> entries = walletService.getLedgerForWallet(walletId);
            return ResponseEntity.ok(entries);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/recent")
    public ResponseEntity<?> getRecentLedgerEntries() {
        try {
            List<LedgerEntry> entries = walletService.getAllRecentLedgerEntries();
            return ResponseEntity.ok(entries);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/verify/{walletId}")
    public ResponseEntity<?> verifyLedgerIntegrity(@PathVariable Long walletId, @AuthenticationPrincipal Jwt caller) {
        checkOwner(caller, walletId);
        try {
            Map<String, Object> result = walletService.verifyLedgerIntegrity(walletId);
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Ledger verification failed: " + e.getMessage()));
        }
    }

    @GetMapping("/count")
    public Map<String, Long> countEntries() {
        return Map.of("count", walletService.countLedgerEntries());
    }

    private void checkOwner(Jwt caller, Long walletId) {
        Long owner;
        try {
            owner = walletService.getWalletById(walletId).getUserId();
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
        Caller.mustOwnOrBeAdmin(caller, owner);
    }
}
