package com.payvault.user.dto;

import jakarta.validation.constraints.NotNull;

public class TwoFactorVerifyRequest {
    @NotNull
    private Long userId;
    private String pin;
    private boolean biometricVerified;

    public TwoFactorVerifyRequest() {}

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getPin() { return pin; }
    public void setPin(String pin) { this.pin = pin; }

    public boolean isBiometricVerified() { return biometricVerified; }
    public void setBiometricVerified(boolean biometricVerified) { this.biometricVerified = biometricVerified; }
}
