import type { LedgerEntry, Payment } from './types';

async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const paise = (rupees: number) => Math.round(rupees * 100);

/**
 * Recalculates the hash chain in the browser (see `book` in wallet.rs). Every hash contains the one before it,
 * so a changed entry breaks the chain. Returns the first broken entry, or null.
 */
export async function findBrokenEntry(newestFirst: LedgerEntry[], userId: number) {
  let previous = 'START';
  for (const e of newestFirst.toReversed()) {
    const text = [userId, e.no, e.reference, e.kind, paise(e.amount), paise(e.balance), Date.parse(e.createdAt), previous, e.note ?? ''].join(':');
    if ((await sha256(text)) !== e.hash) return e;
    previous = e.hash;
  }
  return null;
}

/** A title and a note that people understand, from an entry and the payment it belongs to */
export function explain(entry: LedgerEntry, payments: Payment[] = []) {
  const credit = entry.kind === 'CREDIT';
  const note = entry.note ?? '';
  const payment = payments.find((p) => p.reference === entry.reference);
  if (payment) return { title: credit ? payment.senderName : payment.recipientName, note };
  if (entry.reference === 'WELCOME') return { title: 'Welcome bonus', note: 'Play money to start with' };
  if (entry.reference.startsWith('TXN-')) return { title: credit ? 'Money received' : 'Money sent', note };
  return { title: credit ? 'Money added' : 'Money withdrawn', note };
}
