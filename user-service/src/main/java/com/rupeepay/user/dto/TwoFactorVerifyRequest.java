package com.rupeepay.user.dto;

import jakarta.validation.constraints.NotBlank;

public class TwoFactorVerifyRequest {

    @NotBlank
    private String challengeToken; // from the first login step

    @NotBlank(message = "PIN is required")
    private String pin;

    public String getChallengeToken() { return challengeToken; }
    public void setChallengeToken(String challengeToken) { this.challengeToken = challengeToken; }

    public String getPin() { return pin; }
    public void setPin(String pin) { this.pin = pin; }
}
