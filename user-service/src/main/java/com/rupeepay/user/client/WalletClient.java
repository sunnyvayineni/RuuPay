package com.rupeepay.user.client;

import com.rupeepay.user.dto.WalletCreateRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.Map;

@FeignClient(name = "wallet-service", url = "${wallet-service.url:http://localhost:9082}")
public interface WalletClient {

    @PostMapping("/api/wallets/create")
    Map<String, Object> createWallet(@RequestBody WalletCreateRequest request);
}
