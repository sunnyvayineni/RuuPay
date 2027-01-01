package com.ruupay.transaction.security;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

/** Checks that the signed-in user works with their own account. */
public final class Caller {

    private Caller() {}

    /** For moving money: not even an admin acts for someone else. */
    public static void mustOwn(Jwt token, Long userId) {
        if (!owns(token, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only use your own account.");
        }
    }

    public static void mustOwnOrBeAdmin(Jwt token, Long userId) {
        if (!isAdmin(token)) {
            mustOwn(token, userId);
        }
    }

    public static boolean owns(Jwt token, Long userId) {
        return token.getClaim("userId") instanceof Number id && id.longValue() == userId;
    }

    public static Long id(Jwt token) {
        Number id = token.getClaim("userId");
        return id.longValue();
    }

    public static boolean isAdmin(Jwt token) {
        return "ROLE_ADMIN".equals(token.getClaimAsString("role"));
    }
}
