package com.payvault.wallet.dto;

import java.math.BigDecimal;

public class WalletUpdateRequest {
    private BigDecimal balance;
    private String currency;
    private String status;

    public WalletUpdateRequest() {}

    public WalletUpdateRequest(BigDecimal balance, String currency, String status) {
        this.balance = balance;
        this.currency = currency;
        this.status = status;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    public void setBalance(BigDecimal balance) {
        this.balance = balance;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
