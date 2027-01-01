package com.ruupay.transaction;

import com.ruupay.transaction.client.UserClient;
import com.ruupay.transaction.client.WalletClient;
import com.ruupay.transaction.dto.*;
import com.ruupay.transaction.model.Transaction;
import com.ruupay.transaction.repository.TransactionRepository;
import com.ruupay.transaction.service.TransactionService;
import feign.FeignException;
import feign.Request;
import feign.RetryableException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Map;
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
        TransferRequest req = withPin(new TransferRequest(1L, "bob", null, new BigDecimal("100.00"), "IDEM-001", "Dinner split"));

        when(transactionRepository.findByIdempotencyKey("IDEM-001")).thenReturn(Optional.empty());

        UserProfileDto sender = new UserProfileDto(1L, "alice", "alice@example.com", "Alice Smith");
        UserProfileDto recipient = new UserProfileDto(2L, "bob", "bob@example.com", "Bob Jones");

        when(userClient.getUserById(1L)).thenReturn(sender);
        when(userClient.findUsers("bob")).thenReturn(java.util.List.of(recipient));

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

    @Test
    void lostConnectionIsRetriedWithTheSameReference() {
        twoPeople();
        TransferResult paid = new TransferResult(true, "TXN", 10L, 20L, new BigDecimal("100.00"),
                new BigDecimal("900.00"), "LED-1", "LED-2", LocalDateTime.now(), "Success");
        when(walletClient.transferInternal(any())).thenThrow(noAnswer()).thenReturn(paid);

        TransactionResponse response = transactionService.processTransfer(payment("bob"));

        assertEquals("COMPLETED", response.getStatus());
        ArgumentCaptor<TransferInternalRequest> orders = ArgumentCaptor.forClass(TransferInternalRequest.class);
        verify(walletClient, times(2)).transferInternal(orders.capture());
        assertEquals(1, orders.getAllValues().stream().map(TransferInternalRequest::getTransactionRef).distinct().count());
    }

    @Test
    void paymentStaysPendingWhileTheWalletIsDownAndIsFinishedLater() {
        twoPeople();
        when(walletClient.transferInternal(any())).thenThrow(noAnswer());
        assertEquals("PENDING", transactionService.processTransfer(payment("bob")).getStatus());

        Transaction waiting = new Transaction();
        waiting.setTransactionRef("TXN-WAITING");
        waiting.setStatus("PENDING");
        when(transactionRepository.findTop50ByStatusAndCreatedAtBeforeOrderById(eq("PENDING"), any()))
                .thenReturn(java.util.List.of(waiting));
        reset(walletClient);
        when(walletClient.transferInternal(any())).thenReturn(new TransferResult(true, "TXN-WAITING", 10L, 20L,
                BigDecimal.TEN, BigDecimal.TEN, "LED-1", "LED-2", LocalDateTime.now(), "Success"));
        transactionService.settlePending();
        assertEquals("COMPLETED", waiting.getStatus());
    }

    @Test
    void oneBrokenPaymentDoesNotHoldUpTheOthers() {
        Transaction broken = new Transaction();
        broken.setTransactionRef("TXN-BROKEN");
        Transaction fine = new Transaction();
        fine.setTransactionRef("TXN-FINE");
        when(transactionRepository.findTop50ByStatusAndCreatedAtBeforeOrderById(eq("PENDING"), any()))
                .thenReturn(java.util.List.of(broken, fine));
        when(walletClient.transferInternal(any()))
                .thenThrow(new IllegalStateException("unreadable answer"))
                .thenReturn(new TransferResult(true, "TXN-FINE", 10L, 20L, BigDecimal.TEN, BigDecimal.TEN,
                        "LED-1", "LED-2", LocalDateTime.now(), "Success"));

        transactionService.settlePending();
        assertEquals("COMPLETED", fine.getStatus());
    }

    @Test
    void refusedPaymentIsFailedAndNotRetried() {
        twoPeople();
        when(walletClient.transferInternal(any())).thenThrow(new FeignException.BadRequest("400", call(),
                "{\"error\": \"Insufficient funds. Sender balance: 5\"}".getBytes(StandardCharsets.UTF_8), Map.of()));

        TransactionResponse response = transactionService.processTransfer(payment("bob"));

        assertEquals("FAILED", response.getStatus());
        assertEquals("Insufficient funds in sender wallet", response.getFailureReason());
        verify(walletClient, times(1)).transferInternal(any());
    }

    @Test
    void sameKeyForAnotherAmountIsRefused() {
        Transaction existing = new Transaction();
        existing.setSenderUserId(1L);
        existing.setAmount(new BigDecimal("50.00"));
        when(transactionRepository.findByIdempotencyKey("KEY")).thenReturn(Optional.of(existing));

        assertThrows(IllegalArgumentException.class, () -> transactionService.processTransfer(payment("bob")));
    }

    @Test
    void aWrongPinStopsThePayment() {
        twoPeople();
        doThrow(new FeignException.BadRequest("400", call(), "{\"error\": \"Wrong payment PIN\"}".getBytes(StandardCharsets.UTF_8), Map.of()))
                .when(userClient).checkPaymentPin(eq(1L), any());

        Exception refusal = assertThrows(IllegalArgumentException.class, () -> transactionService.processTransfer(payment("bob")));
        assertEquals("Wrong payment PIN", refusal.getMessage());
        TransferRequest withoutPin = payment("bob");
        withoutPin.setPin(null);
        assertThrows(IllegalArgumentException.class, () -> transactionService.processTransfer(withoutPin));
        verify(walletClient, never()).transferInternal(any());
        verify(transactionRepository, never()).save(any());
    }

    @Test
    void sharedUsernameIsRefused() {
        twoPeople();
        when(userClient.findUsers("sam")).thenReturn(java.util.List.of(
                new UserProfileDto(5L, "sam", "sam1@example.com", "Sam One"),
                new UserProfileDto(6L, "sam", "sam2@example.com", "Sam Two")));

        assertThrows(IllegalArgumentException.class, () -> transactionService.processTransfer(payment("sam")));
        verify(walletClient, never()).transferInternal(any());
    }

    private void twoPeople() {
        when(userClient.getUserById(1L)).thenReturn(new UserProfileDto(1L, "alice", "alice@example.com", "Alice"));
        when(userClient.findUsers("bob")).thenReturn(java.util.List.of(new UserProfileDto(2L, "bob", "bob@example.com", "Bob")));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(call -> call.getArgument(0));
    }

    private static TransferRequest payment(String recipient) {
        return withPin(new TransferRequest(1L, recipient, null, new BigDecimal("100.00"), "KEY", "Dinner"));
    }

    private static TransferRequest withPin(TransferRequest request) {
        request.setPin("4821");
        return request;
    }

    private static Request call() {
        return Request.create(Request.HttpMethod.POST, "/", Map.of(), null, StandardCharsets.UTF_8, null);
    }

    private static FeignException noAnswer() {
        return new RetryableException(-1, "timeout", Request.HttpMethod.POST, (Long) null, call());
    }
}
