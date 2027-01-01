package com.ruupay.transaction.service;

import com.ruupay.transaction.client.WalletClient;
import com.ruupay.transaction.dto.MoneyRequestForm;
import com.ruupay.transaction.dto.Notice;
import com.ruupay.transaction.dto.TransactionResponse;
import com.ruupay.transaction.dto.TransferRequest;
import com.ruupay.transaction.dto.UserProfileDto;
import com.ruupay.transaction.model.MoneyRequest;
import com.ruupay.transaction.model.Transaction;
import com.ruupay.transaction.repository.MoneyRequestRepository;
import com.ruupay.transaction.repository.TransactionRepository;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class MoneyRequestService {

    private static final Logger log = LoggerFactory.getLogger(MoneyRequestService.class);
    private static final int MAX_OPEN_PER_PERSON = 5;

    private final MoneyRequestRepository requests;
    private final TransactionRepository transactions;
    private final TransactionService payments;
    private final WalletClient walletClient;

    public MoneyRequestService(MoneyRequestRepository requests, TransactionRepository transactions,
                               TransactionService payments, WalletClient walletClient) {
        this.requests = requests;
        this.transactions = transactions;
        this.payments = payments;
        this.walletClient = walletClient;
    }

    public MoneyRequest ask(Long requesterId, MoneyRequestForm form) {
        UserProfileDto requester;
        UserProfileDto payer;
        try {
            requester = payments.findPerson(requesterId, null);
            payer = payments.findPerson(form.payerUserId(), form.payerIdentifier());
        } catch (FeignException e) {
            throw new IllegalStateException("The request could not be sent. Please try again.");
        }
        if (requester == null || payer == null) {
            throw new IllegalArgumentException("Person not found. Use their exact Pay ID, username or email.");
        }
        if (requesterId.equals(payer.getId())) {
            throw new IllegalArgumentException("You cannot ask yourself for money");
        }
        if (requests.countByRequesterIdAndPayerIdAndStatus(requesterId, payer.getId(), "OPEN") >= MAX_OPEN_PER_PERSON) {
            throw new IllegalArgumentException(payer.getFullName() + " still has " + MAX_OPEN_PER_PERSON + " open requests from you");
        }
        MoneyRequest request = requests.save(new MoneyRequest(requesterId, requester.getFullName(),
                payer.getId(), payer.getFullName(), form.amount(), form.note()));
        tell(payer.getId(), "REQUESTED", requester.getFullName(), request);
        return request;
    }

    public List<MoneyRequest> of(Long userId) {
        return requests.findTop50ByRequesterIdOrPayerIdOrderByIdDesc(userId, userId);
    }

    /**
     * Pays a request once, however often and from however many devices it is tried: all payments of an
     * attempt use the same idempotency key.
     */
    public TransactionResponse pay(Long id, Long payerId, String pin) {
        MoneyRequest request = find(id);
        if (!request.getPayerId().equals(payerId)) {
            throw new IllegalArgumentException("Request not found");
        }
        if (requests.move(id, List.of("OPEN", "PAYING"), "PAYING", LocalDateTime.now()) == 0) {
            throw new IllegalArgumentException("This request is already closed");
        }
        try {
            TransferRequest transfer = new TransferRequest(payerId, null, request.getRequesterId(),
                    request.getAmount(), request.getPaymentKey(), request.getNote());
            transfer.setPin(pin);
            return payments.processTransfer(transfer);
        } finally {
            follow(request);
        }
    }

    /** The payer says no. */
    public void decline(Long id, Long payerId) {
        MoneyRequest request = find(id);
        if (!request.getPayerId().equals(payerId) || requests.move(id, List.of("OPEN"), "DECLINED", LocalDateTime.now()) == 0) {
            throw new IllegalArgumentException("This request is already closed");
        }
        tell(request.getRequesterId(), "DECLINED", request.getPayerName(), request);
    }

    /** The person who asked takes the request back. */
    public void cancel(Long id, Long requesterId) {
        MoneyRequest request = find(id);
        if (!request.getRequesterId().equals(requesterId) || requests.move(id, List.of("OPEN"), "CANCELLED", LocalDateTime.now()) == 0) {
            throw new IllegalArgumentException("This request is already closed");
        }
        tell(request.getPayerId(), "CANCELLED", request.getRequesterName(), request);
    }

    /** Closes requests whose payment was finished later, and reopens those whose payment never started. */
    @Scheduled(fixedDelayString = "${ruupay.follow-requests-every-ms:3000}")
    public void followOpenPayments() {
        for (MoneyRequest request : requests.findByStatus("PAYING")) {
            boolean started = transactions.findByIdempotencyKey(request.getPaymentKey()).isPresent();
            if (started || request.getChangedAt().isBefore(LocalDateTime.now().minusMinutes(1))) {
                follow(request);
            }
        }
    }

    /** The payment decides about the request, never the other way round. */
    private void follow(MoneyRequest request) {
        Optional<Transaction> payment = transactions.findByIdempotencyKey(request.getPaymentKey());
        String status = payment.map(Transaction::getStatus).orElse("NONE");
        switch (status) {
            case "COMPLETED" -> requests.move(request.getId(), List.of("OPEN", "PAYING", "DECLINED", "CANCELLED"), "PAID", LocalDateTime.now());
            case "FAILED" -> requests.reopen(request.getId(), request.getAttempt());
            case "NONE" -> requests.move(request.getId(), List.of("PAYING"), "OPEN", LocalDateTime.now());
            default -> { } // still on its way
        }
    }

    private MoneyRequest find(Long id) {
        return requests.findById(id).orElseThrow(() -> new IllegalArgumentException("Request not found"));
    }

    /** Only for open pages. Everyone else sees the request when they open the app. */
    private void tell(Long userId, String type, String name, MoneyRequest request) {
        try {
            walletClient.sendNotice(new Notice(userId, type, name, request.getAmount()));
        } catch (RuntimeException e) {
            log.warn("No live notice for request {}: {}", request.getId(), e.getMessage());
        }
    }
}
