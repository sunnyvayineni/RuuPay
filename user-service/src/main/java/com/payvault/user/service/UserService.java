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
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private static final long PIN_STEP_MS = 5 * 60 * 1000;
    private static final int MAX_PIN_ATTEMPTS = 5;
    private static final Set<String> ROLES = Set.of("ROLE_USER", "ROLE_ADMIN");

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
                .or(() -> onlyUserNamed(identifier))
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        // Check if 2-Step Verification is enabled
        if (user.isTwoFactorEnabled()) {
            log.info("2FA challenge triggered for user: {}", user.getEmail());
            return AuthResponse.require2FA(
                    jwtUtil.generateToken(user.getId(), user.getUsername(), user.getEmail(), "ROLE_2FA", PIN_STEP_MS));
        }

        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getEmail(), user.getRole());
        return new AuthResponse(token, user.getId(), user.getUsername(), user.getEmail(), user.getFullName(), user.getRole(), user.isTwoFactorEnabled(), user.isBiometricEnabled());
    }

    /** The second login step. The challenge token proves that the password was right. */
    public AuthResponse verifyTwoFactor(TwoFactorVerifyRequest req) {
        if (!jwtUtil.validateToken(req.getChallengeToken())
                || !"ROLE_2FA".equals(jwtUtil.extractRole(req.getChallengeToken()))) {
            throw new IllegalArgumentException("This login has expired. Sign in again.");
        }
        User user = userRepository.findById(jwtUtil.extractUserId(req.getChallengeToken()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (user.getPinLockedUntil() != null && user.getPinLockedUntil().isAfter(LocalDateTime.now())) {
            throw new IllegalArgumentException("Too many wrong PINs. Try again in 15 minutes.");
        }
        if (user.getSecurityPin() == null || !passwordEncoder.matches(req.getPin(), user.getSecurityPin())) {
            int failed = user.getFailedPins() == null ? 1 : user.getFailedPins() + 1;
            boolean lock = failed >= MAX_PIN_ATTEMPTS;
            user.setFailedPins(lock ? 0 : failed);
            user.setPinLockedUntil(lock ? LocalDateTime.now().plusMinutes(15) : null);
            userRepository.save(user);
            throw new IllegalArgumentException("Invalid 6-digit Security PIN");
        }
        user.setFailedPins(0);
        user.setPinLockedUntil(null);
        userRepository.save(user);

        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getEmail(), user.getRole());
        return new AuthResponse(token, user.getId(), user.getUsername(), user.getEmail(), user.getFullName(), user.getRole(), user.isTwoFactorEnabled(), user.isBiometricEnabled());
    }

    @Transactional
    public void setupTwoFactor(TwoFactorSetupRequest req) {
        User user = userRepository.findById(req.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        String pin = req.getPin() == null ? "" : req.getPin().trim();
        if (!pin.isEmpty() && !pin.matches("\\d{6}")) {
            throw new IllegalArgumentException("The security PIN must have 6 digits");
        }
        if (req.isEnable2fa() && pin.isEmpty() && user.getSecurityPin() == null) {
            throw new IllegalArgumentException("Choose a 6-digit security PIN first");
        }

        user.setTwoFactorEnabled(req.isEnable2fa());
        user.setBiometricEnabled(req.isEnableBiometric());

        if (!pin.isEmpty()) {
            user.setSecurityPin(passwordEncoder.encode(pin));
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
        if (query.trim().length() < 3) {
            return List.of();
        }
        return userRepository.searchUsers(query.trim()).stream()
                .limit(10)
                .map(u -> toProfile(u).publicPart())
                .collect(Collectors.toList());
    }

    public List<UserProfileResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::toProfile)
                .collect(Collectors.toList());
    }

    public List<UserProfileResponse> findExact(String identifier) {
        String wanted = identifier.trim();
        return userRepository.findByEmail(wanted.toLowerCase())
                .map(user -> List.of(user))
                .orElseGet(() -> userRepository.findAllByUsername(wanted)).stream()
                .map(this::toProfile)
                .collect(Collectors.toList());
    }

    public long countUsers() {
        return userRepository.count();
    }

    /** Usernames can repeat, so a username only identifies someone when one person has it. */
    private Optional<User> onlyUserNamed(String username) {
        List<User> found = userRepository.findAllByUsername(username);
        if (found.size() > 1) {
            throw new IllegalArgumentException("Several accounts use this username. Sign in with your email.");
        }
        return found.stream().findFirst();
    }

    private UserProfileResponse toProfile(User u) {
        return new UserProfileResponse(u.getId(), u.getUsername(), u.getEmail(), u.getFullName(), u.getPhone(), u.getRole(), u.getCreatedAt());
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
            String role = req.getRole().trim().toUpperCase();
            if (!ROLES.contains(role)) {
                throw new IllegalArgumentException("Unknown role: " + role);
            }
            user.setRole(role);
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
