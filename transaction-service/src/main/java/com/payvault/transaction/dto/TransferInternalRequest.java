package com.payvault.transaction.dto;

import java.math.BigDecimal;

public class TransferInternalRequest {
    private Long senderUserId;
    private Long recipientUserId;
    private BigDecimal amount;
    private String transactionRef;
    private String description;

    public TransferInternalRequest() {}

    public TransferInternalRequest(Long senderUserId, Long recipientUserId, BigDecimal amount, String transactionRef, String description) {
        this.senderUserId = senderUserId;
        this.recipientUserId = recipientUserId;
        this.amount = amount;
        this.transactionRef = transactionRef;
        this.description = description;
    }

    public Long getSenderUserId() { return senderUserId; }
    public void setSenderUserId(Long senderUserId) { this.senderUserId = senderUserId; }

    public Long getRecipientUserId() { return recipientUserId; }
    public void setRecipientUserId(Long recipientUserId) { this.recipientUserId = recipientUserId; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public String getTransactionRef() { return transactionRef; }
    public void setTransactionRef(String transactionRef) { this.transactionRef = transactionRef; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
