package com.payvault.user.controller;

import com.payvault.user.dto.BankDetailsResponse;
import com.payvault.user.dto.BankLinkRequest;
import com.payvault.user.dto.TwoFactorSetupRequest;
import com.payvault.user.dto.UserProfileResponse;
import com.payvault.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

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
        Object principal = authentication.getCredentials();
        Long userId = null;
        if (principal instanceof Long) {
            userId = (Long) principal;
        } else if (authentication.getPrincipal() instanceof Long) {
            userId = (Long) authentication.getPrincipal();
        }

        if (userId == null && authentication.getName() != null) {
            try {
                UserProfileResponse p = userService.searchUsers(authentication.getName()).stream().findFirst().orElse(null);
                if (p != null) userId = p.getId();
            } catch (Exception ignored) {}
        }

        if (userId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "User ID not identified in token"));
        }

        try {
            UserProfileResponse profile = userService.getProfile(userId);
            return ResponseEntity.ok(profile);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/2fa/setup")
    public ResponseEntity<?> setupTwoFactor(@Valid @RequestBody TwoFactorSetupRequest request) {
        try {
            userService.setupTwoFactor(request);
            return ResponseEntity.ok(Map.of("message", "2-Step Verification settings updated successfully", "enabled", request.isEnable2fa(), "biometric", request.isEnableBiometric()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Failed to update 2FA: " + e.getMessage()));
        }
    }

    @PostMapping("/bank/link")
    public ResponseEntity<?> linkBank(@Valid @RequestBody BankLinkRequest request) {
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
    public ResponseEntity<?> getBankDetails(@PathVariable Long userId) {
        try {
            BankDetailsResponse bank = userService.getLinkedBank(userId);
            return ResponseEntity.ok(bank);
        } catch (Exception e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{userId}")
    public ResponseEntity<?> getUserById(@PathVariable Long userId) {
        try {
            UserProfileResponse profile = userService.getUserById(userId);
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
    public ResponseEntity<?> updateUser(@PathVariable Long userId, @RequestBody com.payvault.user.dto.UserUpdateRequest request) {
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
    public ResponseEntity<?> deleteUser(@PathVariable Long userId) {
        try {
            userService.deleteUser(userId);
            return ResponseEntity.ok(Map.of("message", "User with ID " + userId + " successfully deleted from database"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Deletion failed: " + e.getMessage()));
        }
    }
}
