package com.payvault.user.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.util.HexFormat;

/**
 * Pauses login for an account after too many wrong passwords or PINs.
 *
 * <p>Attempts are counted per account and not per network address, because the address arrives
 * in a header that a visitor can set to anything. Counts are kept in the database: a restart does
 * not clear them, and several copies of this service share them.
 */
@Component
public class LoginAttemptLimiter {

    private final JdbcTemplate database;
    private final int maxAttempts;
    private final Duration pause;
    private final Clock clock;

    @Autowired
    public LoginAttemptLimiter(JdbcTemplate database,
                                  @Value("${payvault.login.max-attempts:5}") int maxAttempts,
                                  @Value("${payvault.login.pause:15m}") Duration pause) {
        this(database, maxAttempts, pause, Clock.systemUTC());
    }

    public LoginAttemptLimiter(JdbcTemplate database, int maxAttempts, Duration pause, Clock clock) {
        this.database = database;
        this.maxAttempts = maxAttempts;
        this.pause = pause;
        this.clock = clock;
    }

    /**
     * Call before checking a password or PIN. The attempt counts as wrong until {@link #succeeded},
     * so many guesses sent at the same moment cannot slip past the limit.
     *
     * <p>A caller with a transaction of its own has to commit it after a wrong password. Otherwise the
     * attempt is not counted.
     */
    @Transactional(noRollbackFor = TooManyAttemptsException.class)
    public void check(String account) {
        String key = hash(account);
        long now = clock.millis();
        long end = now + pause.toMillis();
        int added = database.update(
                "INSERT INTO login_attempts (account, attempts, expires) VALUES (?, 0, ?) ON CONFLICT DO NOTHING", key, end);
        if (added > 0) {
            database.update("DELETE FROM login_attempts WHERE expires <= ?", now);
        }
        // Locks the row until the end of the transaction. Trying during the pause does not extend it.
        database.update("""
                UPDATE login_attempts SET
                    attempts = CASE WHEN expires <= ? THEN 1 ELSE attempts + 1 END,
                    expires = CASE WHEN expires <= ? OR attempts < ? THEN ? ELSE expires END
                WHERE account = ?""", now, now, maxAttempts, end, key);
        database.queryForList("SELECT expires FROM login_attempts WHERE account = ? AND attempts > ?", Long.class, key, maxAttempts)
                .forEach(expires -> {
                    throw new TooManyAttemptsException(Duration.ofMillis(expires - now));
                });
    }

    public void succeeded(String account) {
        database.update("DELETE FROM login_attempts WHERE account = ?", hash(account));
    }

    private static String hash(String account) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(account.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
