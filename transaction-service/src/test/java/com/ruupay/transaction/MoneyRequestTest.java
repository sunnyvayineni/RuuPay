package com.ruupay.transaction;

import com.ruupay.transaction.client.UserClient;
import com.ruupay.transaction.client.WalletClient;
import com.ruupay.transaction.dto.MoneyRequestForm;
import com.ruupay.transaction.dto.TransferInternalRequest;
import com.ruupay.transaction.dto.TransferResult;
import com.ruupay.transaction.dto.UserProfileDto;
import com.ruupay.transaction.model.MoneyRequest;
import com.ruupay.transaction.service.MoneyRequestService;
import com.ruupay.transaction.service.TransactionService;
import feign.FeignException;
import feign.Request;
import feign.RetryableException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {"ruupay.settle-after-seconds=0", "ruupay.settle-every-ms=3600000", "ruupay.follow-requests-every-ms=3600000"})
@ActiveProfiles("test")
class MoneyRequestTest {

    private static final Long ASHA = 1L;
    private static final Long BILAL = 2L;

    @MockBean
    private UserClient userClient;

    @MockBean
    private WalletClient walletClient;

    @Autowired
    private MoneyRequestService requests;

    @Autowired
    private TransactionService payments;

    /** Like wallet-service: pays each reference once */
    private final Set<String> paid = ConcurrentHashMap.newKeySet();

    @BeforeEach
    void twoPeople() {
        when(userClient.getUserById(anyLong())).thenAnswer(call -> {
            Long id = call.getArgument(0);
            return new UserProfileDto(id, "user" + id, id + "@example.com", "Person " + id);
        });
        walletAnswers();
    }

    private void walletAnswers() {
        when(walletClient.transferInternal(any())).thenAnswer(call -> {
            TransferInternalRequest order = call.getArgument(0);
            paid.add(order.getTransactionRef());
            return new TransferResult(true, order.getTransactionRef(), 1L, 2L, order.getAmount(), order.getAmount(),
                    "LED-1", "LED-2", LocalDateTime.now(), "Success");
        });
    }

    private MoneyRequest ashaAsksBilal() {
        return requests.ask(ASHA, new MoneyRequestForm(BILAL, null, new BigDecimal("200.00"), "Dinner"));
    }

    private String statusOf(MoneyRequest request) {
        return requests.of(ASHA).stream().filter(r -> r.getId().equals(request.getId())).findFirst().orElseThrow().getStatus();
    }

    @Test
    void aRequestIsPaidOnceFromManyDevices() {
        MoneyRequest request = ashaAsksBilal();
        verify(walletClient).sendNotice(argThat(notice -> notice.userId().equals(BILAL) && notice.type().equals("REQUESTED")));

        IntStream.range(0, 8).parallel().forEach(device -> {
            try {
                requests.pay(request.getId(), BILAL, "4821");
            } catch (IllegalArgumentException alreadyClosed) {
                assertEquals("This request is already closed", alreadyClosed.getMessage());
            }
        });
        assertEquals(1, paid.size());
        assertEquals("PAID", statusOf(request));
    }

    @Test
    void onlyTheRightPersonAnswers() {
        MoneyRequest request = ashaAsksBilal();
        assertThrows(IllegalArgumentException.class, () -> requests.pay(request.getId(), ASHA, "4821"));
        assertThrows(IllegalArgumentException.class, () -> requests.decline(request.getId(), ASHA));
        assertThrows(IllegalArgumentException.class, () -> requests.cancel(request.getId(), BILAL));
        requests.decline(request.getId(), BILAL);
        assertEquals("DECLINED", statusOf(request));
        assertThrows(IllegalArgumentException.class, () -> requests.pay(request.getId(), BILAL, "4821"));
        assertEquals(0, paid.size());
    }

    @Test
    void afterAWrongPinOrTooLittleMoneyItCanBePaidAgain() {
        MoneyRequest request = ashaAsksBilal();
        doThrow(refusal("Wrong payment PIN")).when(userClient).checkPaymentPin(anyLong(), any());
        assertThrows(IllegalArgumentException.class, () -> requests.pay(request.getId(), BILAL, "0000"));
        assertEquals("OPEN", statusOf(request));

        org.mockito.Mockito.reset(userClient, walletClient);
        twoPeople();
        when(walletClient.transferInternal(any())).thenThrow(refusal("Insufficient funds"));
        assertEquals("FAILED", requests.pay(request.getId(), BILAL, "4821").getStatus());
        assertEquals("OPEN", statusOf(request));

        org.mockito.Mockito.reset(walletClient);
        walletAnswers();
        assertEquals("COMPLETED", requests.pay(request.getId(), BILAL, "4821").getStatus());
        assertEquals("PAID", statusOf(request));
    }

    @Test
    void aPaymentDuringACrashClosesTheRequestLater() {
        MoneyRequest request = ashaAsksBilal();
        when(walletClient.transferInternal(any())).thenThrow(
                new RetryableException(-1, "down", Request.HttpMethod.POST, (Long) null, call()));
        assertEquals("PENDING", requests.pay(request.getId(), BILAL, "4821").getStatus());
        assertEquals("PAYING", statusOf(request));
        assertThrows(IllegalArgumentException.class, () -> requests.cancel(request.getId(), ASHA));

        org.mockito.Mockito.reset(walletClient);
        walletAnswers();
        payments.settlePending();
        requests.followOpenPayments();
        assertEquals("PAID", statusOf(request));
        assertEquals(1, paid.size());
    }

    @Test
    void nobodyIsFloodedWithRequests() {
        Long carol = 77L;
        List<MoneyRequest> five = IntStream.range(0, 5)
                .mapToObj(i -> requests.ask(carol, new MoneyRequestForm(BILAL, null, BigDecimal.TEN, null))).toList();
        assertThrows(IllegalArgumentException.class, () -> requests.ask(carol, new MoneyRequestForm(BILAL, null, BigDecimal.TEN, null)));
        requests.cancel(five.get(0).getId(), carol);
        requests.ask(carol, new MoneyRequestForm(BILAL, null, BigDecimal.TEN, null));
    }

    private static FeignException refusal(String reason) {
        return new FeignException.BadRequest("400", call(), ("{\"error\": \"" + reason + "\"}").getBytes(StandardCharsets.UTF_8), Map.of());
    }

    private static Request call() {
        return Request.create(Request.HttpMethod.POST, "/", Map.of(), null, StandardCharsets.UTF_8, null);
    }
}
