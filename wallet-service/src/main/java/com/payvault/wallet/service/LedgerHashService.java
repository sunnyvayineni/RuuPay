package com.payvault.wallet.service;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

@Service
public class LedgerHashService {

    public String computeChecksum(String entryId, Long walletId, String txRef, String type,
                                  BigDecimal amount, BigDecimal balanceAfter, String previousHash) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String payload = String.format("%s:%d:%s:%s:%s:%s:%s",
                    entryId, walletId, txRef, type, fourDecimals(amount),
                    fourDecimals(balanceAfter), previousHash != null ? previousHash : "GENESIS");
            byte[] encodedhash = digest.digest(payload.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder(2 * encodedhash.length);
            for (byte b : encodedhash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 cryptographic algorithm unavailable", e);
        }
    }

    /** The database keeps 4 decimals. Hash the same text before saving and after loading. */
    private static String fourDecimals(BigDecimal value) {
        return value.setScale(4, RoundingMode.HALF_UP).toPlainString();
    }
}
