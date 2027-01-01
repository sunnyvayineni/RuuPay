package com.rupeepay.user.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Creates the table that LoginAttemptLimiter works with. */
@Entity
@Table(name = "login_attempts")
public class LoginAttempts {

    /** A hash, so the table does not list the names that someone tried. */
    @Id
    @Column(length = 64)
    private String account;

    @Column(nullable = false)
    private int attempts;

    /** Milliseconds since 1970 */
    @Column(nullable = false)
    private long expires;
}
