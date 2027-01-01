package com.rupeepay.user.dto;

public class AuthResponse {
    private String token;
    private String challengeToken;
    private String type = "Bearer";
    private Long id;
    private String username;
    private String email;
    private String fullName;
    private String role;
    private boolean twoFactorRequired = false;
    private boolean twoFactorEnabled = false;
    private boolean biometricEnabled = false;

    public AuthResponse() {}

    public AuthResponse(String token, Long id, String username, String email, String fullName, String role) {
        this.token = token;
        this.id = id;
        this.username = username;
        this.email = email;
        this.fullName = fullName;
        this.role = role;
    }

    public AuthResponse(String token, Long id, String username, String email, String fullName, String role, boolean twoFactorEnabled, boolean biometricEnabled) {
        this.token = token;
        this.id = id;
        this.username = username;
        this.email = email;
        this.fullName = fullName;
        this.role = role;
        this.twoFactorEnabled = twoFactorEnabled;
        this.biometricEnabled = biometricEnabled;
    }

    /** The password was right, but the PIN is still needed. */
    public static AuthResponse require2FA(String challengeToken) {
        AuthResponse res = new AuthResponse();
        res.challengeToken = challengeToken;
        res.setTwoFactorRequired(true);
        res.setTwoFactorEnabled(true);
        return res;
    }

    public String getChallengeToken() { return challengeToken; }

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public boolean isTwoFactorRequired() { return twoFactorRequired; }
    public void setTwoFactorRequired(boolean twoFactorRequired) { this.twoFactorRequired = twoFactorRequired; }

    public boolean isTwoFactorEnabled() { return twoFactorEnabled; }
    public void setTwoFactorEnabled(boolean twoFactorEnabled) { this.twoFactorEnabled = twoFactorEnabled; }

    public boolean isBiometricEnabled() { return biometricEnabled; }
    public void setBiometricEnabled(boolean biometricEnabled) { this.biometricEnabled = biometricEnabled; }
}
