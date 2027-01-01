package com.ruupay.wallet;

import com.ruupay.wallet.dto.TransferInternalRequest;
import com.ruupay.wallet.dto.TransferResult;
import com.ruupay.wallet.model.LedgerEntry;
import com.ruupay.wallet.model.Wallet;
import com.ruupay.wallet.repository.LedgerRepository;
import com.ruupay.wallet.repository.TransferOutcomeRepository;
import com.ruupay.wallet.repository.WalletRepository;
import com.ruupay.wallet.service.LedgerHashService;
import com.ruupay.wallet.service.WalletService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class WalletServiceTest {

    @Mock
    private WalletRepository walletRepository;

    @Mock
    private LedgerRepository ledgerRepository;

    @Mock
    private LedgerHashService ledgerHashService;

    @Mock
    private TransferOutcomeRepository outcomes;

    @Mock
    private ApplicationEventPublisher events;

    @InjectMocks
    private WalletService walletService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testTransferInternalSuccess() {
        Wallet sender = new Wallet(1L, "RP-WAL-11111111", new BigDecimal("500.00"), "INR", "ACTIVE");
        sender.setId(10L);

        Wallet recipient = new Wallet(2L, "RP-WAL-22222222", new BigDecimal("100.00"), "INR", "ACTIVE");
        recipient.setId(20L);

        when(walletRepository.findByUserIdForUpdate(1L)).thenReturn(Optional.of(sender));
        when(walletRepository.findByUserIdForUpdate(2L)).thenReturn(Optional.of(recipient));
        when(ledgerRepository.findTopByWalletIdOrderByIdDesc(anyLong())).thenReturn(Optional.empty());
        when(ledgerHashService.computeChecksum(any(), any(), any(), any(), any(), any(), any())).thenReturn("mock-hash");

        TransferInternalRequest request = new TransferInternalRequest(1L, 2L, new BigDecimal("150.00"), "TX-REF-123", "Payment");
        TransferResult result = walletService.transferInternal(request);

        assertTrue(result.isSuccess());
        assertEquals(new BigDecimal("350.00"), sender.getBalance());
        assertEquals(new BigDecimal("250.00"), recipient.getBalance());
        verify(walletRepository, times(2)).save(any(Wallet.class));
        verify(ledgerRepository, times(2)).save(any(LedgerEntry.class));
    }

    @Test
    void testTransferInsufficientFunds() {
        Wallet sender = new Wallet(1L, "RP-WAL-11111111", new BigDecimal("50.00"), "USD", "ACTIVE");
        Wallet recipient = new Wallet(2L, "RP-WAL-22222222", new BigDecimal("100.00"), "USD", "ACTIVE");

        when(walletRepository.findByUserIdForUpdate(1L)).thenReturn(Optional.of(sender));
        when(walletRepository.findByUserIdForUpdate(2L)).thenReturn(Optional.of(recipient));

        TransferInternalRequest request = new TransferInternalRequest(1L, 2L, new BigDecimal("150.00"), "TX-REF-123", "Payment");
        assertThrows(IllegalArgumentException.class, () -> walletService.transferInternal(request));
    }
}
