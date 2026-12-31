package com.payvault.transaction.client;

import com.payvault.transaction.dto.TransferInternalRequest;
import com.payvault.transaction.dto.TransferResult;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "wallet-service", url = "${wallet-service.url:http://localhost:9082}")
public interface WalletClient {

    @PostMapping("/api/wallets/transfer-internal")
    TransferResult transferInternal(@RequestBody TransferInternalRequest request);
}
