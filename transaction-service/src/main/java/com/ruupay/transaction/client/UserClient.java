package com.ruupay.transaction.client;

import com.ruupay.transaction.dto.UserProfileDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;
import java.util.Map;

@FeignClient(name = "user-service", url = "${user-service.url:http://localhost:9081}")
public interface UserClient {

    @GetMapping("/api/users/{userId}")
    UserProfileDto getUserById(@PathVariable("userId") Long userId);

    /** Answers 400 if the PIN is wrong, and 429 after too many wrong ones. */
    @PostMapping("/api/users/{userId}/payment-pin/check")
    void checkPaymentPin(@PathVariable("userId") Long userId, @RequestBody Map<String, String> pin);

    @GetMapping("/api/users/find")
    List<UserProfileDto> findUsers(@RequestParam("identifier") String identifier);
}
