package com.payvault.user.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Usernames CAN be the same across different users
    @Column(nullable = false, length = 64)
    private String username;

    // Email is STRICTLY UNIQUE (1 person = 1 account per email)
    @Column(unique = true, nullable = false, length = 128)
    private String email;

    @Column(nullable = false, length = 255)
    private String password;

    @Column(nullable = false, length = 100)
    private String fullName;

    @Column(length = 30)
    private String phone;

    @Column(nullable = false, length = 30)
    private String role; // ROLE_USER, ROLE_ADMIN

    // 2-Step Verification & Biometrics
    @Column(name = "two_factor_enabled")
    private boolean twoFactorEnabled = false;

    @Column(name = "security_pin")
    private String securityPin; // Encrypted 6-digit transaction PIN

    @Column(name = "biometric_enabled")
    private boolean biometricEnabled = false;

    @Column(name = "failed_pins")
    private Integer failedPins;

    @Column(name = "pin_locked_until")
    private LocalDateTime pinLockedUntil;

    // Real-Time Banking Rails Linking
    @Column(name = "linked_bank_name")
    private String linkedBankName;

    @Column(name = "linked_account_number")
    private String linkedAccountNumber;

    @Column(name = "linked_ifsc")
    private String linkedIfsc;

    @Column(name = "linked_account_holder")
    private String linkedAccountHolder;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.role == null) {
            this.role = "ROLE_USER";
        }
    }

    public User() {}

    public User(String username, String email, String password, String fullName, String phone, String role) {
        this.username = username;
        this.email = email;
        this.password = password;
        this.fullName = fullName;
        this.phone = phone;
        this.role = role;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public boolean isTwoFactorEnabled() { return twoFactorEnabled; }
    public void setTwoFactorEnabled(boolean twoFactorEnabled) { this.twoFactorEnabled = twoFactorEnabled; }

    public String getSecurityPin() { return securityPin; }
    public void setSecurityPin(String securityPin) { this.securityPin = securityPin; }

    public boolean isBiometricEnabled() { return biometricEnabled; }
    public void setBiometricEnabled(boolean biometricEnabled) { this.biometricEnabled = biometricEnabled; }

    public Integer getFailedPins() { return failedPins; }
    public void setFailedPins(Integer failedPins) { this.failedPins = failedPins; }

    public LocalDateTime getPinLockedUntil() { return pinLockedUntil; }
    public void setPinLockedUntil(LocalDateTime pinLockedUntil) { this.pinLockedUntil = pinLockedUntil; }

    public String getLinkedBankName() { return linkedBankName; }
    public void setLinkedBankName(String linkedBankName) { this.linkedBankName = linkedBankName; }

    public String getLinkedAccountNumber() { return linkedAccountNumber; }
    public void setLinkedAccountNumber(String linkedAccountNumber) { this.linkedAccountNumber = linkedAccountNumber; }

    public String getLinkedIfsc() { return linkedIfsc; }
    public void setLinkedIfsc(String linkedIfsc) { this.linkedIfsc = linkedIfsc; }

    public String getLinkedAccountHolder() { return linkedAccountHolder; }
    public void setLinkedAccountHolder(String linkedAccountHolder) { this.linkedAccountHolder = linkedAccountHolder; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
