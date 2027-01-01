package com.payvault.user.security;

import java.time.Duration;

public class TooManyAttemptsException extends RuntimeException {

    public TooManyAttemptsException(Duration wait) {
        super("Too many wrong attempts. Try again in " + Math.max(1, (wait.toSeconds() + 59) / 60) + " min.");
    }
}
