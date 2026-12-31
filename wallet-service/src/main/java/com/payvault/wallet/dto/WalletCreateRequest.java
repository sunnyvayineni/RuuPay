package com.payvault.wallet.dto;

import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public class WalletCreateRequest {
    @NotNull(message = "User ID is required")
    private Long userId;
    private String currency;
    private BigDecimal initialBalance;

    public WalletCreateRequest() {}

    public WalletCreateRequest(Long userId, String currency, BigDecimal initialBalance) {
        this.userId = userId;
        this.currency = currency;
        this.initialBalance = initialBalance;
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public BigDecimal getInitialBalance() { return initialBalance; }
    public void setInitialBalance(BigDecimal initialBalance) { this.initialBalance = initialBalance; }
}
