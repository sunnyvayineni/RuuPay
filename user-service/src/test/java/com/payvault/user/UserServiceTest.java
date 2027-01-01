package com.payvault.user;

import com.payvault.user.dto.RegisterRequest;
import com.payvault.user.dto.AuthResponse;
import com.payvault.user.model.User;
import com.payvault.user.repository.UserRepository;
import com.payvault.user.security.JwtUtil;
import com.payvault.user.security.LoginAttemptLimiter;
import com.payvault.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtUtil jwtUtil;

    @Mock
    private LoginAttemptLimiter attemptLimiter;

    @InjectMocks
    private UserService userService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testRegisterSuccess() {
        RegisterRequest req = new RegisterRequest("testuser", "test@payvault.com", "password123", "Test User", "1234567890");

        when(userRepository.existsByEmail("test@payvault.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("encodedPassword");

        User savedUser = new User("testuser", "test@payvault.com", "encodedPassword", "Test User", "1234567890", "ROLE_USER");
        savedUser.setId(1L);

        when(userRepository.save(any(User.class))).thenReturn(savedUser);
        when(jwtUtil.generateToken(1L, "testuser", "test@payvault.com", "ROLE_USER")).thenReturn("mock-jwt-token");

        AuthResponse response = userService.register(req);

        assertNotNull(response);
        assertEquals("testuser", response.getUsername());
        assertEquals("mock-jwt-token", response.getToken());
        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    void testRegisterDuplicateEmailFails() {
        RegisterRequest req = new RegisterRequest("sameuser", "existing@payvault.com", "password123", "Test User", "1234567890");
        when(userRepository.existsByEmail("existing@payvault.com")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> userService.register(req));
        verify(userRepository, never()).save(any(User.class));
    }
}
