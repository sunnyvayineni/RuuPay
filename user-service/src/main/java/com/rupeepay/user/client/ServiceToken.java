package com.rupeepay.user.client;

import com.rupeepay.user.security.JwtUtil;
import feign.RequestInterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Signs calls to wallet-service, so that it can tell them from calls by a user. */
@Configuration
public class ServiceToken {

    @Bean
    RequestInterceptor serviceTokenInterceptor(JwtUtil jwtUtil) {
        return request -> request.header("Authorization",
                "Bearer " + jwtUtil.generateToken(0L, "user-service", "", "ROLE_SERVICE", 60_000));
    }
}
