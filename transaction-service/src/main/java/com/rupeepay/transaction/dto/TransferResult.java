package com.rupeepay.transaction.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class TransferResult {
    private boolean success;
    private String transactionRef;
    private Long senderWalletId;
    private Long recipientWalletId;
    private BigDecimal amount;
    private BigDecimal senderNewBalance;
    private String senderDebitLedgerId;
    private String recipientCreditLedgerId;
    private LocalDateTime timestamp;
    private String message;

    public TransferResult() {}

    public TransferResult(boolean success, String transactionRef, Long senderWalletId, Long recipientWalletId,
                          BigDecimal amount, BigDecimal senderNewBalance, String senderDebitLedgerId,
                          String recipientCreditLedgerId, LocalDateTime timestamp, String message) {
        this.success = success;
        this.transactionRef = transactionRef;
        this.senderWalletId = senderWalletId;
        this.recipientWalletId = recipientWalletId;
        this.amount = amount;
        this.senderNewBalance = senderNewBalance;
        this.senderDebitLedgerId = senderDebitLedgerId;
        this.recipientCreditLedgerId = recipientCreditLedgerId;
        this.timestamp = timestamp;
        this.message = message;
    }

    public boolean isSuccess() { return success; }
    public void setSuccess(boolean success) { this.success = success; }

    public String getTransactionRef() { return transactionRef; }
    public void setTransactionRef(String transactionRef) { this.transactionRef = transactionRef; }

    public Long getSenderWalletId() { return senderWalletId; }
    public void setSenderWalletId(Long senderWalletId) { this.senderWalletId = senderWalletId; }

    public Long getRecipientWalletId() { return recipientWalletId; }
    public void setRecipientWalletId(Long recipientWalletId) { this.recipientWalletId = recipientWalletId; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public BigDecimal getSenderNewBalance() { return senderNewBalance; }
    public void setSenderNewBalance(BigDecimal senderNewBalance) { this.senderNewBalance = senderNewBalance; }

    public String getSenderDebitLedgerId() { return senderDebitLedgerId; }
    public void setSenderDebitLedgerId(String senderDebitLedgerId) { this.senderDebitLedgerId = senderDebitLedgerId; }

    public String getRecipientCreditLedgerId() { return recipientCreditLedgerId; }
    public void setRecipientCreditLedgerId(String recipientCreditLedgerId) { this.recipientCreditLedgerId = recipientCreditLedgerId; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
