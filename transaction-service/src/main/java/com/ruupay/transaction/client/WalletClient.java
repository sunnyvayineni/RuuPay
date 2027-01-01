package com.ruupay.transaction.client;

import com.ruupay.transaction.dto.Notice;
import com.ruupay.transaction.dto.TransferInternalRequest;
import com.ruupay.transaction.dto.TransferResult;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "wallet-service", url = "${wallet-service.url:http://localhost:9082}")
public interface WalletClient {

    @PostMapping("/api/wallets/transfer-internal")
    TransferResult transferInternal(@RequestBody TransferInternalRequest request);

    @PostMapping("/api/wallets/notices")
    void sendNotice(@RequestBody Notice notice);
}
