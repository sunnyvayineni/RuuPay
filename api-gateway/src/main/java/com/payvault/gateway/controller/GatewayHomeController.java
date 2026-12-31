package com.payvault.gateway.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
public class GatewayHomeController {

    @GetMapping("/")
    public ResponseEntity<Map<String, Object>> index() {
        return ResponseEntity.ok(Map.of(
                "service", "PayVault Financial - API Gateway",
                "status", "ONLINE",
                "port", 9080,
                "timestamp", Instant.now().toString(),
                "routes", List.of(
                        Map.of("path", "/api/users/**", "target", "lb://USER-SERVICE", "description", "Authentication & User Management"),
                        Map.of("path", "/api/wallets/**", "target", "lb://WALLET-SERVICE", "description", "Wallet Balance & Lock Management"),
                        Map.of("path", "/api/ledger/**", "target", "lb://WALLET-SERVICE", "description", "Chained SHA-256 Financial Ledger"),
                        Map.of("path", "/api/transactions/**", "target", "lb://TRANSACTION-SERVICE", "description", "P2P Transfers & Idempotency")
                ),
                "dashboard", "http://localhost:9000",
                "eurekaRegistry", "http://localhost:9761"
        ));
    }

    @GetMapping("/actuator/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "gateway", "HEALTHY",
                "timestamp", Instant.now().toString()
        ));
    }
}
