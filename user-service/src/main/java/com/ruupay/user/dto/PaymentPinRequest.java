package com.ruupay.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record PaymentPinRequest(
        @NotBlank(message = "Enter your password") String password,
        @Pattern(regexp = "\\d{4}", message = "The payment PIN must have 4 digits") @NotBlank String pin) {
}
