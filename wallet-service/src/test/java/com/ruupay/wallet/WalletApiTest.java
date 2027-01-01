package com.ruupay.wallet;

import com.ruupay.wallet.dto.DepositRequest;
import com.ruupay.wallet.dto.TransferInternalRequest;
import com.ruupay.wallet.dto.WalletCreateRequest;
import com.ruupay.wallet.dto.WithdrawRequest;
import com.ruupay.wallet.model.LedgerEntry;
import com.ruupay.wallet.repository.LedgerRepository;
import com.ruupay.wallet.service.WalletService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WalletApiTest {

    private static final AtomicLong NEXT_USER = new AtomicLong(1);

    @Autowired private MockMvc mvc;
    @Autowired private WalletService wallets;
    @Autowired private LedgerRepository ledger;

    private Long alice;
    private Long bob;

    @BeforeEach
    void twoWallets() {
        alice = newUser();
        bob = newUser();
    }

    @Test
    void nobodyGetsInWithoutSigningIn() throws Exception {
        mvc.perform(get("/api/wallets/user/" + alice)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/wallets/deposit").contentType(MediaType.APPLICATION_JSON).content(deposit(alice)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void usersOnlyReachTheirOwnWallet() throws Exception {
        Long bobsWallet = wallets.getWalletByUserId(bob).getId();
        mvc.perform(get("/api/wallets/user/" + alice).with(user(alice))).andExpect(status().isOk());
        mvc.perform(get("/api/wallets/user/" + bob).with(user(alice))).andExpect(status().isForbidden());
        mvc.perform(get("/api/ledger/wallet/" + bobsWallet).with(user(alice))).andExpect(status().isForbidden());
        mvc.perform(post("/api/wallets/deposit").with(user(alice)).contentType(MediaType.APPLICATION_JSON).content(deposit(bob)))
                .andExpect(status().isForbidden());
    }

    @Test
    void usersCannotUseInternalOrAdminRequests() throws Exception {
        Long wallet = wallets.getWalletByUserId(alice).getId();
        mvc.perform(put("/api/wallets/" + wallet).with(user(alice)).contentType(MediaType.APPLICATION_JSON).content("{\"balance\": 1000000}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/wallets/transfer-internal").with(user(alice)).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/wallets/all").with(user(alice))).andExpect(status().isForbidden());
    }

    @Test
    void repeatedTransferIsPaidOnce() {
        TransferInternalRequest order = new TransferInternalRequest(alice, bob, new BigDecimal("100.00"), "TXN-" + alice, "Dinner");
        wallets.transferInternal(order);
        wallets.transferInternal(order);

        assertEquals(0, new BigDecimal("900").compareTo(wallets.getWalletByUserId(alice).getBalance()));
        assertEquals(0, new BigDecimal("1100").compareTo(wallets.getWalletByUserId(bob).getBalance()));
    }

    @Test
    void aRefusedTransferIsNeverPaidLater() {
        TransferInternalRequest order = new TransferInternalRequest(alice, bob, new BigDecimal("1500.00"), "TXN-R" + alice, "Rent");
        assertThrows(IllegalArgumentException.class, () -> wallets.transferInternal(order));
        wallets.deposit(new DepositRequest(alice, new BigDecimal("1000.00"), null, null));

        // A delayed copy of the request arrives now, when there is enough money
        assertThrows(IllegalArgumentException.class, () -> wallets.transferInternal(order));
        assertBalance(alice, "2000");
        assertBalance(bob, "1000");
    }

    @Test
    void repeatedDepositsAndWithdrawalsCountOnce() {
        DepositRequest deposit = new DepositRequest(alice, new BigDecimal("50.00"), "DEP-" + alice, null);
        wallets.deposit(deposit);
        wallets.deposit(deposit);
        assertBalance(alice, "1050");

        WithdrawRequest withdrawal = new WithdrawRequest(alice, new BigDecimal("20.00"), "WTH-" + alice, null);
        wallets.withdraw(withdrawal);
        wallets.withdraw(withdrawal);
        assertBalance(alice, "1030");

        assertThrows(IllegalArgumentException.class,
                () -> wallets.deposit(new DepositRequest(alice, new BigDecimal("60.00"), "DEP-" + alice, null)));
        assertBalance(alice, "1030");
    }

    @Test
    void aMissingWalletIsCreatedWithItsWelcomeMoney() {
        Long carol = NEXT_USER.getAndIncrement(); // registered while wallet-service was down
        wallets.transferInternal(new TransferInternalRequest(alice, carol, new BigDecimal("100.00"), "TXN-C" + carol, null));
        assertBalance(carol, "25100");

        Long dave = NEXT_USER.getAndIncrement();
        wallets.deposit(new DepositRequest(dave, new BigDecimal("50.00"), null, null));
        assertBalance(dave, "25050");
    }

    @Test
    void openPagesHearAboutTheirOwnMoneyOnly() throws Exception {
        mvc.perform(get("/api/wallets/events")).andExpect(status().isUnauthorized());
        MockHttpServletResponse bobsPage = openPage(bob);
        Long stranger = newUser();
        MockHttpServletResponse strangersPage = openPage(stranger);

        wallets.transferInternal(new TransferInternalRequest(alice, bob, new BigDecimal("75.00"), "TXN-E" + alice, "Lunch"));
        for (int i = 0; i < 100 && !bobsPage.getContentAsString().contains("Lunch"); i++) {
            Thread.sleep(50);
        }
        String received = bobsPage.getContentAsString();
        assertTrue(received.contains("\"type\":\"CREDIT\""), received);
        assertTrue(received.contains("Lunch"), received);
        assertFalse(received.contains("DEBIT"), received);
        assertOnlyNewsOf(bob, received);
        assertOnlyNewsOf(stranger, strangersPage.getContentAsString());
    }

    /** News about the welcome money may still arrive after the page was opened, but it is the owner's own. */
    private static void assertOnlyNewsOf(Long owner, String received) {
        received.lines().filter(line -> line.startsWith("data:"))
                .forEach(line -> assertTrue(line.contains("\"userId\":" + owner + ","), line));
    }

    private MockHttpServletResponse openPage(Long user) throws Exception {
        return mvc.perform(get("/api/wallets/events").with(user(user)))
                .andExpect(request().asyncStarted()).andReturn().getResponse();
    }

    private void assertBalance(Long user, String expected) {
        assertEquals(0, new BigDecimal(expected).compareTo(wallets.getWalletByUserId(user).getBalance()));
    }

    @Test
    void ledgerCheckAcceptsRealEntriesAndFindsChanges() throws Exception {
        wallets.transferInternal(new TransferInternalRequest(alice, bob, new BigDecimal("12.50"), "TXN-L" + alice, null));
        Long wallet = wallets.getWalletByUserId(alice).getId();
        mvc.perform(get("/api/ledger/verify/" + wallet).with(user(alice)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verified").value(true))
                .andExpect(jsonPath("$.entryCount").value(2));

        List<LedgerEntry> entries = ledger.findByWalletIdOrderByIdAsc(wallet);
        entries.get(0).setAmount(new BigDecimal("5000"));
        ledger.save(entries.get(0));
        mvc.perform(get("/api/ledger/verify/" + wallet).with(user(alice)))
                .andExpect(jsonPath("$.verified").value(false));
    }

    @Test
    void acceptsAmountsAsTheDatabaseReturnsThem() throws Exception {
        mvc.perform(post("/api/wallets/transfer-internal")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_SERVICE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"senderUserId\": " + alice + ", \"recipientUserId\": " + bob
                                + ", \"amount\": 100.0000, \"transactionRef\": \"TXN-D" + alice + "\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void amountsHaveAtMostTwoDecimals() throws Exception {
        mvc.perform(post("/api/wallets/deposit").with(user(alice)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\": " + alice + ", \"amount\": 1.005}"))
                .andExpect(status().isBadRequest());
    }

    private Long newUser() {
        Long id = NEXT_USER.getAndIncrement();
        wallets.createWallet(new WalletCreateRequest(id, "INR", new BigDecimal("1000.00")));
        return id;
    }

    private static String deposit(Long userId) {
        return "{\"userId\": " + userId + ", \"amount\": 50}";
    }

    private static RequestPostProcessor user(Long id) {
        return jwt().jwt(token -> token.claim("userId", id).claim("role", "ROLE_USER"))
                .authorities(new SimpleGrantedAuthority("ROLE_USER"));
    }
}
