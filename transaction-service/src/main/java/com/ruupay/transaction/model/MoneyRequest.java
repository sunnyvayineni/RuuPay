package com.ruupay.transaction.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Someone asks someone else for money. */
@Entity
@Table(name = "money_requests", indexes = {
        @Index(name = "idx_request_requester", columnList = "requesterId"),
        @Index(name = "idx_request_payer", columnList = "payerId")
})
public class MoneyRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long requesterId;

    private String requesterName;

    @Column(nullable = false)
    private Long payerId;

    private String payerName;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Column(length = 140)
    private String note;

    /** OPEN, PAYING, PAID, DECLINED or CANCELLED */
    @Column(nullable = false, length = 20)
    private String status = "OPEN";

    /** Goes up when a payment was refused, so that the next try is a new payment */
    @Column(nullable = false)
    private int attempt = 1;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime changedAt = LocalDateTime.now();

    protected MoneyRequest() {}

    public MoneyRequest(Long requesterId, String requesterName, Long payerId, String payerName, BigDecimal amount, String note) {
        this.requesterId = requesterId;
        this.requesterName = requesterName;
        this.payerId = payerId;
        this.payerName = payerName;
        this.amount = amount;
        this.note = note;
    }

    public Long getId() { return id; }
    public Long getRequesterId() { return requesterId; }
    public String getRequesterName() { return requesterName; }
    public Long getPayerId() { return payerId; }
    public String getPayerName() { return payerName; }
    public BigDecimal getAmount() { return amount; }
    public String getNote() { return note; }
    public String getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    @JsonIgnore
    public LocalDateTime getChangedAt() { return changedAt; }

    @JsonIgnore
    public int getAttempt() { return attempt; }

    /** All payments for one attempt share this key, so only one of them can move money. */
    @JsonIgnore
    public String getPaymentKey() { return "request-" + id + "-" + attempt; }
}
