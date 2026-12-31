package com.payvault.transaction;

import com.payvault.transaction.client.UserClient;
import com.payvault.transaction.client.WalletClient;
import com.payvault.transaction.dto.*;
import com.payvault.transaction.model.Transaction;
import com.payvault.transaction.repository.TransactionRepository;
import com.payvault.transaction.service.TransactionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class TransactionServiceTest {

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private UserClient userClient;

    @Mock
    private WalletClient walletClient;

    @InjectMocks
    private TransactionService transactionService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testProcessTransferSuccess() {
        TransferRequest req = new TransferRequest(1L, "bob", null, new BigDecimal("100.00"), "IDEM-001", "Dinner split");

        when(transactionRepository.findByIdempotencyKey("IDEM-001")).thenReturn(Optional.empty());

        UserProfileDto sender = new UserProfileDto(1L, "alice", "alice@payvault.com", "Alice Smith");
        UserProfileDto recipient = new UserProfileDto(2L, "bob", "bob@payvault.com", "Bob Jones");

        when(userClient.getUserById(1L)).thenReturn(sender);
        when(userClient.lookupUsers("bob")).thenReturn(java.util.List.of(recipient));

        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TransferResult transferResult = new TransferResult(
                true, "TXN-TEST", 10L, 20L, new BigDecimal("100.00"),
                new BigDecimal("900.00"), "LED-DEBIT-1", "LED-CREDIT-2", LocalDateTime.now(), "Success"
        );
        when(walletClient.transferInternal(any())).thenReturn(transferResult);

        TransactionResponse response = transactionService.processTransfer(req);

        assertNotNull(response);
        assertEquals("COMPLETED", response.getStatus());
        assertEquals("alice", response.getSenderUsername());
        assertEquals("bob", response.getRecipientUsername());
        assertEquals(new BigDecimal("100.00"), response.getAmount());
    }

    @Test
    void testIdempotencyReturnsExistingTransaction() {
        Transaction existing = new Transaction();
        existing.setId(99L);
        existing.setTransactionRef("TXN-EXISTING");
        existing.setIdempotencyKey("IDEM-REPEAT");
        existing.setSenderUserId(1L);
        existing.setRecipientUserId(2L);
        existing.setAmount(new BigDecimal("50.00"));
        existing.setStatus("COMPLETED");

        when(transactionRepository.findByIdempotencyKey("IDEM-REPEAT")).thenReturn(Optional.of(existing));

        TransferRequest req = new TransferRequest(1L, "bob", 2L, new BigDecimal("50.00"), "IDEM-REPEAT", "Duplicate request");
        TransactionResponse response = transactionService.processTransfer(req);

        assertNotNull(response);
        assertEquals("TXN-EXISTING", response.getTransactionRef());
        verify(walletClient, never()).transferInternal(any());
    }
}
