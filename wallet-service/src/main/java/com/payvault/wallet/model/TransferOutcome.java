package com.payvault.wallet.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** The final answer to a transfer. A repeated request gets the same answer, also when it was a no. */
@Entity
@Table(name = "transfer_outcomes")
public class TransferOutcome {

    @Id
    @Column(length = 64)
    private String transactionRef;

    /** Why the transfer was refused, or null if it was paid */
    @Column(length = 500)
    private String refusal;
}
