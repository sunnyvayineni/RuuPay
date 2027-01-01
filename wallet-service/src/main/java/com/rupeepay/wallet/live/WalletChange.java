package com.rupeepay.wallet.live;

import java.math.BigDecimal;

/** One new ledger entry, as the owner's open pages receive it. */
public record WalletChange(Long userId, String type, BigDecimal amount, BigDecimal balance,
                           String reference, String description) {
}
