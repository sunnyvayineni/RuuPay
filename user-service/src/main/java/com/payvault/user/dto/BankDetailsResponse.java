package com.payvault.user.dto;

public class BankDetailsResponse {
    private boolean linked;
    private String bankName;
    private String accountNumberMasked;
    private String ifsc;
    private String accountHolder;

    public BankDetailsResponse() {}

    public BankDetailsResponse(boolean linked, String bankName, String accountNumberMasked, String ifsc, String accountHolder) {
        this.linked = linked;
        this.bankName = bankName;
        this.accountNumberMasked = accountNumberMasked;
        this.ifsc = ifsc;
        this.accountHolder = accountHolder;
    }

    public static BankDetailsResponse unlinked() {
        return new BankDetailsResponse(false, null, null, null, null);
    }

    public boolean isLinked() { return linked; }
    public void setLinked(boolean linked) { this.linked = linked; }

    public String getBankName() { return bankName; }
    public void setBankName(String bankName) { this.bankName = bankName; }

    public String getAccountNumberMasked() { return accountNumberMasked; }
    public void setAccountNumberMasked(String accountNumberMasked) { this.accountNumberMasked = accountNumberMasked; }

    public String getIfsc() { return ifsc; }
    public void setIfsc(String ifsc) { this.ifsc = ifsc; }

    public String getAccountHolder() { return accountHolder; }
    public void setAccountHolder(String accountHolder) { this.accountHolder = accountHolder; }
}
