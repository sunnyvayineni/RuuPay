package com.ruupay.transaction.controller;

import com.ruupay.transaction.dto.MoneyRequestForm;
import com.ruupay.transaction.model.MoneyRequest;
import com.ruupay.transaction.security.Caller;
import com.ruupay.transaction.service.MoneyRequestService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/transactions/requests")
public class MoneyRequestController {

    private final MoneyRequestService requests;

    public MoneyRequestController(MoneyRequestService requests) {
        this.requests = requests;
    }

    /** Requests to and from the caller, newest first */
    @GetMapping
    public List<MoneyRequest> mine(@AuthenticationPrincipal Jwt caller) {
        return requests.of(Caller.id(caller));
    }

    @PostMapping
    public MoneyRequest ask(@Valid @RequestBody MoneyRequestForm form, @AuthenticationPrincipal Jwt caller) {
        return requests.ask(Caller.id(caller), form);
    }

    @PostMapping("/{id}/pay")
    public ResponseEntity<?> pay(@PathVariable Long id, @RequestBody Map<String, String> body, @AuthenticationPrincipal Jwt caller) {
        return TransactionController.answer(requests.pay(id, Caller.id(caller), body.get("pin")));
    }

    @PostMapping("/{id}/decline")
    public Map<String, Boolean> decline(@PathVariable Long id, @AuthenticationPrincipal Jwt caller) {
        requests.decline(id, Caller.id(caller));
        return Map.of("ok", true);
    }

    @PostMapping("/{id}/cancel")
    public Map<String, Boolean> cancel(@PathVariable Long id, @AuthenticationPrincipal Jwt caller) {
        requests.cancel(id, Caller.id(caller));
        return Map.of("ok", true);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<?> refused(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    ResponseEntity<?> unavailable(IllegalStateException e) {
        return ResponseEntity.status(503).body(Map.of("error", e.getMessage()));
    }
}
