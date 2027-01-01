package com.ruupay.user.service;

import com.ruupay.user.model.User;
import com.ruupay.user.repository.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Creates the invented companies for recharges and bills. They are normal accounts with a wallet, so a bill
 * is paid exactly like a payment to a person. Nobody can sign in to them: their password is random and not kept.
 */
@Component
public class Billers implements ApplicationRunner {

    private static final String[][] ALL = {
            {"MOBILE", "Tara Mobile"}, {"MOBILE", "Nila Telecom"},
            {"ELECTRICITY", "Surya Electricity"}, {"ELECTRICITY", "Coastal Power"},
            {"WATER", "Krishna Water Board"}, {"GAS", "Agni Gas"},
            {"INTERNET", "Vega Fibernet"}, {"TV", "Akash Play TV"},
    };

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public Billers(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        for (String[] biller : ALL) {
            String payId = biller[1].toLowerCase().replace(' ', '.');
            if (users.existsByEmail(payId + "@billers.invalid")) {
                continue;
            }
            User user = new User(payId, payId + "@billers.invalid", passwordEncoder.encode(UUID.randomUUID().toString()),
                    biller[1], null, "ROLE_BILLER");
            user.setPayId(payId);
            user.setBillerKind(biller[0]);
            try {
                users.save(user);
            } catch (DataIntegrityViolationException e) {
                // another copy of this service was faster
            }
        }
    }
}
