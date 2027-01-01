package com.rupeepay.wallet.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public class BankTransactionRequest {
    @NotNull(message = "User ID is required")
    private Long userId;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "1.00", message = "Minimum transaction amount is 1.00")
    @Digits(integer = 12, fraction = 2, message = "Amount can have at most 2 decimals")
    private BigDecimal amount;

    @Size(max = 60)
    private String bankName;
    private String accountNumber;
    private String ifsc;
    @Size(max = 10)
    private String paymentMode; // UPI, IMPS, NEFT, RTGS
    @Size(max = 40)
    private String utr; // Unique Transaction Reference

    public BankTransactionRequest() {}

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public String getBankName() { return bankName; }
    public void setBankName(String bankName) { this.bankName = bankName; }

    public String getAccountNumber() { return accountNumber; }
    public void setAccountNumber(String accountNumber) { this.accountNumber = accountNumber; }

    public String getIfsc() { return ifsc; }
    public void setIfsc(String ifsc) { this.ifsc = ifsc; }

    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String paymentMode) { this.paymentMode = paymentMode; }

    public String getUtr() { return utr; }
    public void setUtr(String utr) { this.utr = utr; }
}
