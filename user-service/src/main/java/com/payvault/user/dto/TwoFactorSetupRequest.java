package com.payvault.user.dto;

import jakarta.validation.constraints.NotNull;

public class TwoFactorSetupRequest {
    @NotNull
    private Long userId;
    private String pin; // 6-digit security PIN
    private boolean enable2fa;
    private boolean enableBiometric;

    public TwoFactorSetupRequest() {}

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getPin() { return pin; }
    public void setPin(String pin) { this.pin = pin; }

    public boolean isEnable2fa() { return enable2fa; }
    public void setEnable2fa(boolean enable2fa) { this.enable2fa = enable2fa; }

    public boolean isEnableBiometric() { return enableBiometric; }
    public void setEnableBiometric(boolean enableBiometric) { this.enableBiometric = enableBiometric; }
}
