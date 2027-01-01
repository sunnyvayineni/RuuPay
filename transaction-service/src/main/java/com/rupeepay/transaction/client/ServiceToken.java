package com.rupeepay.transaction.client;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import feign.RequestInterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import javax.crypto.SecretKey;
import java.time.Instant;

/** Signs calls to the other services, so that they can tell them from calls by a user. */
@Configuration
public class ServiceToken {

    @Bean
    RequestInterceptor serviceTokenInterceptor(SecretKey signingKey) {
        JwtEncoder encoder = new NimbusJwtEncoder(new ImmutableSecret<>(signingKey));
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return request -> {
            Instant now = Instant.now();
            JwtClaimsSet claims = JwtClaimsSet.builder()
                    .subject("transaction-service")
                    .claim("role", "ROLE_SERVICE")
                    .issuedAt(now)
                    .expiresAt(now.plusSeconds(60))
                    .build();
            String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
            request.header("Authorization", "Bearer " + token);
        };
    }
}
