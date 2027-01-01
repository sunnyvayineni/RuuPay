import type { LedgerEntry, Payment } from './types';

async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Recalculates the hash chain in the browser (see LedgerHashService.java). Every hash contains the one
 * before it, so a changed entry breaks the chain. Returns the first broken entry, or null.
 */
export async function findBrokenEntry(newestFirst: LedgerEntry[]) {
  let previous = 'GENESIS';
  for (const entry of newestFirst.toReversed()) {
    const text = [
      entry.entryId,
      entry.walletId,
      entry.transactionRef,
      entry.entryType,
      entry.amount.toFixed(4),
      entry.balanceAfter.toFixed(4),
      previous,
    ].join(':');
    if ((await sha256(text)) !== entry.checksumHash) return entry;
    previous = entry.checksumHash;
  }
  return null;
}

/** A title and a note that people understand, from an entry and the payment it belongs to */
export function explain(entry: LedgerEntry, payments: Payment[] = []) {
  const payment = payments.find((p) => p.transactionRef === entry.transactionRef);
  const credit = entry.entryType === 'CREDIT';
  if (payment) {
    return {
      title: credit ? `From ${payment.senderUsername}` : `To ${payment.recipientUsername}`,
      note: payment.description ?? '',
      person: credit ? payment.senderUsername : payment.recipientUsername,
    };
  }
  if (entry.transactionRef.startsWith('INIT-')) return { title: 'Welcome money', note: 'To try RupeePay', person: null };
  if (entry.transactionRef.startsWith('ADJ-')) return { title: 'Correction by an admin', note: '', person: null };
  if (entry.transactionRef.startsWith('TXN-')) return { title: credit ? 'Money received' : 'Money sent', note: '', person: null };
  return { title: credit ? 'Money added' : 'Money withdrawn', note: entry.description ?? '', person: null };
}
