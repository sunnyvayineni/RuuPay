package com.rupeepay.user;

import com.rupeepay.user.dto.RegisterRequest;
import com.rupeepay.user.dto.AuthResponse;
import com.rupeepay.user.model.User;
import com.rupeepay.user.repository.UserRepository;
import com.rupeepay.user.security.JwtUtil;
import com.rupeepay.user.security.LoginAttemptLimiter;
import com.rupeepay.user.service.UserService;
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
        RegisterRequest req = new RegisterRequest("testuser", "test@example.com", "password123", "Test User", "1234567890");

        when(userRepository.existsByEmail("test@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("encodedPassword");

        User savedUser = new User("testuser", "test@example.com", "encodedPassword", "Test User", "1234567890", "ROLE_USER");
        savedUser.setId(1L);

        when(userRepository.save(any(User.class))).thenReturn(savedUser);
        when(jwtUtil.generateToken(1L, "testuser", "test@example.com", "ROLE_USER")).thenReturn("mock-jwt-token");

        AuthResponse response = userService.register(req);

        assertNotNull(response);
        assertEquals("testuser", response.getUsername());
        assertEquals("mock-jwt-token", response.getToken());
        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    void testRegisterDuplicateEmailFails() {
        RegisterRequest req = new RegisterRequest("sameuser", "existing@example.com", "password123", "Test User", "1234567890");
        when(userRepository.existsByEmail("existing@example.com")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> userService.register(req));
        verify(userRepository, never()).save(any(User.class));
    }
}
