package com.ruupay.user.dto;

import java.time.LocalDateTime;

public class UserProfileResponse {
    private Long id;
    private String username;
    private String email;
    private String fullName;
    private String phone;
    private String role;
    private LocalDateTime createdAt;
    private Boolean twoFactorEnabled;
    private Boolean paymentPinSet;
    private String payId;
    private String billerKind;

    public UserProfileResponse() {}

    public UserProfileResponse(Long id, String username, String email, String fullName, String phone, String role, LocalDateTime createdAt) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.fullName = fullName;
        this.phone = phone;
        this.role = role;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    /** Only filled in for the owner's own profile */
    public Boolean getTwoFactorEnabled() { return twoFactorEnabled; }
    public void setTwoFactorEnabled(Boolean twoFactorEnabled) { this.twoFactorEnabled = twoFactorEnabled; }

    /** Only filled in for the owner's own profile */
    public Boolean getPaymentPinSet() { return paymentPinSet; }
    public void setPaymentPinSet(Boolean paymentPinSet) { this.paymentPinSet = paymentPinSet; }

    public String getPayId() { return payId; }
    public void setPayId(String payId) { this.payId = payId; }

    public String getBillerKind() { return billerKind; }
    public void setBillerKind(String billerKind) { this.billerKind = billerKind; }

    /** What other users may see. */
    public UserProfileResponse publicPart() {
        UserProfileResponse shown = new UserProfileResponse(id, username, null, fullName, null, null, null);
        shown.setPayId(payId);
        shown.setBillerKind(billerKind);
        return shown;
    }
}
