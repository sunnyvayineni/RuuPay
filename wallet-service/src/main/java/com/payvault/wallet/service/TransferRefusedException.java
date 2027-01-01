package com.payvault.wallet.service;

/** A final no: this transfer will never be paid. */
public class TransferRefusedException extends IllegalArgumentException {

    public TransferRefusedException(String reason) {
        super(reason);
    }
}
