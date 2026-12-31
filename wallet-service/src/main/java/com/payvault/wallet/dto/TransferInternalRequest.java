package com.payvault.wallet.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public class TransferInternalRequest {
    @NotNull(message = "Sender User ID is required")
    private Long senderUserId;

    @NotNull(message = "Recipient User ID is required")
    private Long recipientUserId;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be greater than 0")
    @Digits(integer = 12, fraction = 2, message = "Amount can have at most 2 decimals")
    private BigDecimal amount;

    @NotBlank
    @Size(max = 64)
    private String transactionRef;
    @Size(max = 140, message = "Description can have at most 140 characters")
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
