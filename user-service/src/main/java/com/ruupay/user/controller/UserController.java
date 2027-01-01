package com.ruupay.user.controller;

import com.ruupay.user.dto.BankDetailsResponse;
import com.ruupay.user.dto.BankLinkRequest;
import com.ruupay.user.dto.PaymentPinRequest;
import com.ruupay.user.dto.TwoFactorSetupRequest;
import com.ruupay.user.dto.UserProfileResponse;
import com.ruupay.user.security.TooManyAttemptsException;
import com.ruupay.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/profile")
    public ResponseEntity<?> getCurrentUserProfile(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unauthorized"));
        }
        try {
            UserProfileResponse profile = userService.getProfile(callerId(authentication));
            return ResponseEntity.ok(profile);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/2fa/setup")
    public ResponseEntity<?> setupTwoFactor(@Valid @RequestBody TwoFactorSetupRequest request, Authentication authentication) {
        mustOwn(authentication, request.getUserId());
        try {
            userService.setupTwoFactor(request);
            return ResponseEntity.ok(Map.of("message", "2-Step Verification settings updated successfully", "enabled", request.isEnable2fa(), "biometric", request.isEnableBiometric()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Failed to update 2FA: " + e.getMessage()));
        }
    }

    @PutMapping("/payment-pin")
    public ResponseEntity<?> setPaymentPin(@Valid @RequestBody PaymentPinRequest request, Authentication authentication) {
        return pinAnswer(() -> userService.setPaymentPin(callerId(authentication), request));
    }

    /** For transaction-service, before money moves. */
    @PostMapping("/{userId}/payment-pin/check")
    public ResponseEntity<?> checkPaymentPin(@PathVariable Long userId, @RequestBody Map<String, String> request) {
        return pinAnswer(() -> userService.checkPaymentPin(userId, request.get("pin")));
    }

    private static ResponseEntity<?> pinAnswer(Runnable work) {
        try {
            work.run();
            return ResponseEntity.ok(Map.of("ok", true));
        } catch (TooManyAttemptsException e) {
            return ResponseEntity.status(429).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/billers")
    public List<UserProfileResponse> getBillers() {
        return userService.getBillers();
    }

    @PostMapping("/bank/link")
    public ResponseEntity<?> linkBank(@Valid @RequestBody BankLinkRequest request, Authentication authentication) {
        mustOwn(authentication, request.getUserId());
        try {
            BankDetailsResponse bank = userService.linkBankAccount(request);
            return ResponseEntity.ok(bank);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Failed to link bank account: " + e.getMessage()));
        }
    }

    @GetMapping("/bank/{userId}")
    public ResponseEntity<?> getBankDetails(@PathVariable Long userId, Authentication authentication) {
        mustOwn(authentication, userId);
        try {
            BankDetailsResponse bank = userService.getLinkedBank(userId);
            return ResponseEntity.ok(bank);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{userId}")
    public ResponseEntity<?> getUserById(@PathVariable Long userId, Authentication authentication) {
        try {
            UserProfileResponse profile = userService.getUserById(userId);
            if (!isOwn(authentication, userId) && !has(authentication, "ROLE_ADMIN") && !has(authentication, "ROLE_SERVICE")) {
                profile = profile.publicPart();
            }
            return ResponseEntity.ok(profile);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/lookup")
    public ResponseEntity<?> lookupUsers(@RequestParam String query) {
        try {
            List<UserProfileResponse> results = userService.searchUsers(query);
            return ResponseEntity.ok(results);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    /** For the other services: accounts whose email or username is exactly this. */
    @GetMapping("/find")
    public List<UserProfileResponse> findUsers(@RequestParam String identifier) {
        return userService.findExact(identifier);
    }

    @GetMapping("/count")
    public Map<String, Long> countUsers() {
        return Map.of("count", userService.countUsers());
    }

    @GetMapping("/all")
    public ResponseEntity<?> getAllUsers() {
        try {
            List<UserProfileResponse> users = userService.getAllUsers();
            return ResponseEntity.ok(users);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{userId}")
    public ResponseEntity<?> updateUser(@PathVariable Long userId, @RequestBody com.ruupay.user.dto.UserUpdateRequest request, Authentication authentication) {
        if (!has(authentication, "ROLE_ADMIN")) {
            mustOwn(authentication, userId);
            if (request.getRole() != null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only an admin can change roles.");
            }
        }
        try {
            UserProfileResponse updated = userService.updateUser(userId, request);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Update failed: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{userId}")
    public ResponseEntity<?> deleteUser(@PathVariable Long userId, Authentication authentication) {
        if (!has(authentication, "ROLE_ADMIN")) {
            mustOwn(authentication, userId);
        }
        try {
            userService.deleteUser(userId);
            return ResponseEntity.ok(Map.of("message", "User with ID " + userId + " successfully deleted from database"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Deletion failed: " + e.getMessage()));
        }
    }

    private static Long callerId(Authentication authentication) {
        return (Long) authentication.getCredentials(); // set by JwtAuthenticationFilter
    }

    private static boolean isOwn(Authentication authentication, Long userId) {
        return userId.equals(callerId(authentication));
    }

    private static boolean has(Authentication authentication, String role) {
        return authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals(role));
    }

    private static void mustOwn(Authentication authentication, Long userId) {
        if (!isOwn(authentication, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only use your own account.");
        }
    }
}
