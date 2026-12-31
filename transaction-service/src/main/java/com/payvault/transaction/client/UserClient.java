package com.payvault.transaction.client;

import com.payvault.transaction.dto.UserProfileDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(name = "user-service", url = "${user-service.url:http://localhost:9081}")
public interface UserClient {

    @GetMapping("/api/users/{userId}")
    UserProfileDto getUserById(@PathVariable("userId") Long userId);

    @GetMapping("/api/users/find")
    List<UserProfileDto> findUsers(@RequestParam("identifier") String identifier);
}
