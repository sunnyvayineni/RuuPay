package com.ruupay.user.service;

import com.ruupay.user.client.WalletClient;
import com.ruupay.user.dto.*;
import com.ruupay.user.model.User;
import com.ruupay.user.repository.UserRepository;
import com.ruupay.user.security.JwtUtil;
import com.ruupay.user.security.LoginAttemptLimiter;
import com.ruupay.user.security.TooManyAttemptsException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private static final long PIN_STEP_MS = 5 * 60 * 1000;
    private static final Set<String> ROLES = Set.of("ROLE_USER", "ROLE_ADMIN");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final WalletClient walletClient;
    private final LoginAttemptLimiter attemptLimiter;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil,
                       WalletClient walletClient,
                       LoginAttemptLimiter attemptLimiter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.walletClient = walletClient;
        this.attemptLimiter = attemptLimiter;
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

        user.setPayId(freePayId(user.getUsername()));
        if (req.getPaymentPin() != null) {
            user.setPaymentPin(passwordEncoder.encode(req.getPaymentPin()));
        }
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
        Optional<User> found = userRepository.findByEmail(identifier.toLowerCase())
                .or(() -> onlyUserNamed(identifier));

        // Unknown names are limited too, so the pause does not reveal which accounts exist
        String account = found.map(u -> "password:" + u.getId()).orElse("unknown:" + identifier.toLowerCase());
        attemptLimiter.check(account);
        User user = found.orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Invalid email or password");
        }
        attemptLimiter.succeeded(account);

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

        String account = "pin:" + user.getId();
        attemptLimiter.check(account);
        if (user.getSecurityPin() == null || !passwordEncoder.matches(req.getPin(), user.getSecurityPin())) {
            throw new IllegalArgumentException("Invalid 6-digit Security PIN");
        }
        attemptLimiter.succeeded(account);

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

    /** "Asha Reddy" becomes asha.reddy, or asha.reddy482 if that is taken. */
    private String freePayId(String username) {
        String wanted = username.toLowerCase().replaceAll("[^a-z0-9]+", ".").replaceAll("^\\.|\\.$", "");
        if (wanted.length() < 3) {
            wanted = "user" + wanted;
        }
        String payId = wanted;
        while (userRepository.existsByPayId(payId)) {
            payId = wanted + ThreadLocalRandom.current().nextInt(100, 100_000);
        }
        return payId;
    }

    /** Needs the password, so an open browser is not enough to replace the PIN. */
    public void setPaymentPin(Long userId, PaymentPinRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        String account = "password:" + userId;
        attemptLimiter.check(account);
        if (!passwordEncoder.matches(req.password(), user.getPassword())) {
            throw new IllegalArgumentException("This password is not right");
        }
        attemptLimiter.succeeded(account);
        user.setPaymentPin(passwordEncoder.encode(req.pin()));
        userRepository.save(user);
        log.info("User {} changed the payment PIN", userId);
    }

    /**
     * Called by transaction-service before money moves. One transaction from counting to comparing, so
     * payments of one person that arrive together are checked one after the other: right PINs never use
     * up the attempts. Wrong ones are saved, although this method throws.
     */
    @Transactional(noRollbackFor = {IllegalArgumentException.class, TooManyAttemptsException.class})
    public void checkPaymentPin(Long userId, String pin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (user.getPaymentPin() == null) {
            throw new IllegalArgumentException("Set up your payment PIN first");
        }
        String account = "payment-pin:" + userId;
        attemptLimiter.check(account);
        if (pin == null || !passwordEncoder.matches(pin, user.getPaymentPin())) {
            throw new IllegalArgumentException("Wrong payment PIN");
        }
        attemptLimiter.succeeded(account);
    }

    /** The companies people can pay bills to */
    public List<UserProfileResponse> getBillers() {
        return userRepository.findByBillerKindIsNotNullOrderById().stream()
                .map(u -> toProfile(u).publicPart())
                .collect(Collectors.toList());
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
        UserProfileResponse profile = toProfile(user);
        profile.setTwoFactorEnabled(user.isTwoFactorEnabled());
        profile.setPaymentPinSet(user.getPaymentPin() != null);
        return profile;
    }

    public UserProfileResponse getUserById(Long userId) {
        return getProfile(userId);
    }

    public List<UserProfileResponse> searchUsers(String query) {
        if (query.trim().toLowerCase().endsWith("@ruupay")) { // a whole Pay ID, for example from a QR code
            return findExact(query).stream().map(UserProfileResponse::publicPart).collect(Collectors.toList());
        }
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
        // Before the email, so nobody can take over a Pay ID by registering it as an email address
        if (wanted.toLowerCase().endsWith("@ruupay")) {
            return userRepository.findByPayId(wanted.toLowerCase().replace("@ruupay", "")).stream()
                    .map(this::toProfile)
                    .collect(Collectors.toList());
        }
        return userRepository.findByEmail(wanted.toLowerCase())
                .map(user -> List.of(user))
                .orElseGet(() -> userRepository.findAllByUsername(wanted)).stream()
                .map(this::toProfile)
                .collect(Collectors.toList());
    }

    public long countUsers() {
        return userRepository.countByBillerKindIsNull();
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
        UserProfileResponse profile = new UserProfileResponse(u.getId(), u.getUsername(), u.getEmail(), u.getFullName(), u.getPhone(), u.getRole(), u.getCreatedAt());
        profile.setPayId(u.getPayId());
        profile.setBillerKind(u.getBillerKind());
        return profile;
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
        log.info("Updated user {} in ruupay_user_db", userId);
        return toProfile(updated);
    }

    @Transactional
    public void deleteUser(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new IllegalArgumentException("User not found with id: " + userId);
        }
        userRepository.deleteById(userId);
        log.info("Deleted user {} from ruupay_user_db", userId);
    }
}
