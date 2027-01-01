package com.ruupay.transaction.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public class TransferRequest {

    @NotNull(message = "Sender User ID is required")
    private Long senderUserId;

    private String recipientIdentifier; // email or username or account number or user id string

    private Long recipientUserId;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Transfer amount must be at least 0.01")
    @Digits(integer = 12, fraction = 2, message = "Amount can have at most 2 decimals")
    private BigDecimal amount;

    @Size(max = 128)
    private String idempotencyKey;

    @Size(max = 140, message = "Description can have at most 140 characters")
    private String description;

    private String pin; // the payment PIN of the sender

    public TransferRequest() {}

    public TransferRequest(Long senderUserId, String recipientIdentifier, Long recipientUserId,
                           BigDecimal amount, String idempotencyKey, String description) {
        this.senderUserId = senderUserId;
        this.recipientIdentifier = recipientIdentifier;
        this.recipientUserId = recipientUserId;
        this.amount = amount;
        this.idempotencyKey = idempotencyKey;
        this.description = description;
    }

    public String getPin() { return pin; }
    public void setPin(String pin) { this.pin = pin; }

    public Long getSenderUserId() { return senderUserId; }
    public void setSenderUserId(Long senderUserId) { this.senderUserId = senderUserId; }

    public String getRecipientIdentifier() { return recipientIdentifier; }
    public void setRecipientIdentifier(String recipientIdentifier) { this.recipientIdentifier = recipientIdentifier; }

    public Long getRecipientUserId() { return recipientUserId; }
    public void setRecipientUserId(Long recipientUserId) { this.recipientUserId = recipientUserId; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
