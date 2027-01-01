package com.ruupay.transaction.dto;

import java.math.BigDecimal;

/** News for the open pages of a user: REQUESTED, DECLINED or CANCELLED by the person with this name */
public record Notice(Long userId, String type, String name, BigDecimal amount) {
}
