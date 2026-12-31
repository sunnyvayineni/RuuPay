package com.payvault.wallet.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class BankTransactionResponse {
    private boolean success;
    private String utr;
    private String type; // BANK_LOAD / BANK_PAYOUT
    private BigDecimal amount;
    private BigDecimal newBalance;
    private String bankName;
    private String accountNumberMasked;
    private String paymentMode;
    private LocalDateTime timestamp;
    private String message;

    public BankTransactionResponse() {}

    public BankTransactionResponse(boolean success, String utr, String type, BigDecimal amount, BigDecimal newBalance,
                                   String bankName, String accountNumberMasked, String paymentMode,
                                   LocalDateTime timestamp, String message) {
        this.success = success;
        this.utr = utr;
        this.type = type;
        this.amount = amount;
        this.newBalance = newBalance;
        this.bankName = bankName;
        this.accountNumberMasked = accountNumberMasked;
        this.paymentMode = paymentMode;
        this.timestamp = timestamp;
        this.message = message;
    }

    public boolean isSuccess() { return success; }
    public void setSuccess(boolean success) { this.success = success; }

    public String getUtr() { return utr; }
    public void setUtr(String utr) { this.utr = utr; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public BigDecimal getNewBalance() { return newBalance; }
    public void setNewBalance(BigDecimal newBalance) { this.newBalance = newBalance; }

    public String getBankName() { return bankName; }
    public void setBankName(String bankName) { this.bankName = bankName; }

    public String getAccountNumberMasked() { return accountNumberMasked; }
    public void setAccountNumberMasked(String accountNumberMasked) { this.accountNumberMasked = accountNumberMasked; }

    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String paymentMode) { this.paymentMode = paymentMode; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
