package com.ruupay.wallet.live;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/** News about a money request: REQUESTED, DECLINED or CANCELLED by the person with this name */
public record Notice(@NotNull Long userId, @NotBlank String type, String name, BigDecimal amount) {
}
