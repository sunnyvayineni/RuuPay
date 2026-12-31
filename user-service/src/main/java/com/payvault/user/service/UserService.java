package com.payvault.user.service;

import com.payvault.user.client.WalletClient;
import com.payvault.user.dto.*;
import com.payvault.user.model.User;
import com.payvault.user.repository.UserRepository;
import com.payvault.user.security.JwtUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final WalletClient walletClient;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil,
                       WalletClient walletClient) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.walletClient = walletClient;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String normalizedEmail = req.getEmail().trim().toLowerCase();

        // 1 person = strictly 1 account per email (usernames can be duplicated)
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("An account is already registered with email '" + req.getEmail() + "'. Only 1 account per email is allowed.");
        }

        User user = new User(
                req.getUsername().trim(),
                normalizedEmail,
                passwordEncoder.encode(req.getPassword()),
                req.getFullName().trim(),
                req.getPhone() != null ? req.getPhone().trim() : null,
                "ROLE_USER"
        );

        User savedUser = userRepository.save(user);

        // Auto-provision user wallet in wallet-service
        try {
            WalletCreateRequest walletReq = new WalletCreateRequest(
                    savedUser.getId(),
                    "INR",
                    new BigDecimal("25000.00") // Welcome initial funding in INR
            );
            walletClient.createWallet(walletReq);
            log.info("Provisioned initial wallet for user id: {}", savedUser.getId());
        } catch (Exception e) {
            log.warn("Could not immediately auto-provision wallet via Feign: {}. Wallet will be provisioned on-demand.", e.getMessage());
        }

        String token = jwtUtil.generateToken(savedUser.getId(), savedUser.getUsername(), savedUser.getEmail(), savedUser.getRole());

        return new AuthResponse(token, savedUser.getId(), savedUser.getUsername(), savedUser.getEmail(), savedUser.getFullName(), savedUser.getRole());
    }

    public AuthResponse login(AuthRequest req) {
        String identifier = req.getUsernameOrEmail().trim();
        User user = userRepository.findByEmail(identifier.toLowerCase())
                .or(() -> userRepository.findByUsername(identifier))
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        // Check if 2-Step Verification is enabled
        if (user.isTwoFactorEnabled()) {
            log.info("2FA challenge triggered for user: {}", user.getEmail());
            return AuthResponse.require2FA(user.getId(), user.getEmail(), user.getUsername(), user.isBiometricEnabled());
        }

        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getEmail(), user.getRole());
        return new AuthResponse(token, user.getId(), user.getUsername(), user.getEmail(), user.getFullName(), user.getRole(), user.isTwoFactorEnabled(), user.isBiometricEnabled());
    }

    public AuthResponse verifyTwoFactor(TwoFactorVerifyRequest req) {
        User user = userRepository.findById(req.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (req.isBiometricVerified()) {
            log.info("Biometric fingerprint / faceID verified successfully for user id: {}", user.getId());
        } else if (req.getPin() != null && user.getSecurityPin() != null) {
            if (!passwordEncoder.matches(req.getPin(), user.getSecurityPin())) {
                throw new IllegalArgumentException("Invalid 6-digit Security PIN");
            }
        } else {
            throw new IllegalArgumentException("2-Step Verification failed: PIN or Biometric required");
        }

        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getEmail(), user.getRole());
        return new AuthResponse(token, user.getId(), user.getUsername(), user.getEmail(), user.getFullName(), user.getRole(), user.isTwoFactorEnabled(), user.isBiometricEnabled());
    }

    @Transactional
    public void setupTwoFactor(TwoFactorSetupRequest req) {
        User user = userRepository.findById(req.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        user.setTwoFactorEnabled(req.isEnable2fa());
        user.setBiometricEnabled(req.isEnableBiometric());

        if (req.getPin() != null && !req.getPin().trim().isEmpty()) {
            user.setSecurityPin(passwordEncoder.encode(req.getPin().trim()));
        }

        userRepository.save(user);
        log.info("Updated 2FA settings for user: {} (enabled: {}, biometric: {})", user.getId(), req.isEnable2fa(), req.isEnableBiometric());
    }

    @Transactional
    public BankDetailsResponse linkBankAccount(BankLinkRequest req) {
        User user = userRepository.findById(req.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        user.setLinkedBankName(req.getBankName().trim());
        user.setLinkedAccountNumber(req.getAccountNumber().trim());
        user.setLinkedIfsc(req.getIfsc().trim().toUpperCase());
        user.setLinkedAccountHolder(req.getAccountHolder().trim());

        userRepository.save(user);
        log.info("Linked bank account ({}) for user: {}", req.getBankName(), user.getId());

        String masked = maskAccountNumber(req.getAccountNumber().trim());
        return new BankDetailsResponse(true, user.getLinkedBankName(), masked, user.getLinkedIfsc(), user.getLinkedAccountHolder());
    }

    public BankDetailsResponse getLinkedBank(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (user.getLinkedAccountNumber() == null) {
            return BankDetailsResponse.unlinked();
        }

        String masked = maskAccountNumber(user.getLinkedAccountNumber());
        return new BankDetailsResponse(true, user.getLinkedBankName(), masked, user.getLinkedIfsc(), user.getLinkedAccountHolder());
    }

    private String maskAccountNumber(String acc) {
        if (acc == null || acc.length() <= 4) return "••••" + acc;
        return "••••••••" + acc.substring(acc.length() - 4);
    }

    public UserProfileResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found with id: " + userId));

        return new UserProfileResponse(user.getId(), user.getUsername(), user.getEmail(), user.getFullName(), user.getPhone(), user.getRole(), user.getCreatedAt());
    }

    public UserProfileResponse getUserById(Long userId) {
        return getProfile(userId);
    }

    public List<UserProfileResponse> searchUsers(String query) {
        return userRepository.searchUsers(query).stream()
                .map(u -> new UserProfileResponse(u.getId(), u.getUsername(), u.getEmail(), u.getFullName(), u.getPhone(), u.getRole(), u.getCreatedAt()))
                .collect(Collectors.toList());
    }

    public List<UserProfileResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(u -> new UserProfileResponse(u.getId(), u.getUsername(), u.getEmail(), u.getFullName(), u.getPhone(), u.getRole(), u.getCreatedAt()))
                .collect(Collectors.toList());
    }

    @Transactional
    public UserProfileResponse updateUser(Long userId, UserUpdateRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found with id: " + userId));

        if (req.getFullName() != null && !req.getFullName().isBlank()) {
            user.setFullName(req.getFullName().trim());
        }
        if (req.getEmail() != null && !req.getEmail().isBlank()) {
            String newEmail = req.getEmail().trim().toLowerCase();
            if (!newEmail.equalsIgnoreCase(user.getEmail()) && userRepository.existsByEmail(newEmail)) {
                throw new IllegalArgumentException("Email already taken: " + newEmail);
            }
            user.setEmail(newEmail);
        }
        if (req.getPhone() != null) {
            user.setPhone(req.getPhone().trim());
        }
        if (req.getRole() != null && !req.getRole().isBlank()) {
            user.setRole(req.getRole().trim());
        }

        User updated = userRepository.save(user);
        log.info("Updated user {} in payvault_user_db", userId);
        return new UserProfileResponse(updated.getId(), updated.getUsername(), updated.getEmail(), updated.getFullName(), updated.getPhone(), updated.getRole(), updated.getCreatedAt());
    }

    @Transactional
    public void deleteUser(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new IllegalArgumentException("User not found with id: " + userId);
        }
        userRepository.deleteById(userId);
        log.info("Deleted user {} from payvault_user_db", userId);
    }
}
