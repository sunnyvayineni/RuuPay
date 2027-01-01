export type Code = { payId: string; amount: string; note: string };

const PAY_ID = /^[a-z][a-z0-9.-]{2,29}$/;

/** A QR code holds a link, so the camera app of any phone can open it too. */
export function paymentLink(origin: string, { payId, amount, note }: Code) {
  const details = new URLSearchParams({ ...(amount && { amount }), ...(note && { note }) }).toString();
  return `${origin}/pay/${payId}${details && `?${details}`}`;
}

/** Takes only the Pay ID, amount and note out of a code. It never opens the address in it. */
export function readCode(text: string): Code | 'real-upi' | null {
  if (/^upi:/i.test(text)) return 'real-upi';
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  const payId = url.pathname.match(/^\/pay\/([^/]+)\/?$/)?.[1]?.toLowerCase();
  if (!payId || !PAY_ID.test(payId)) return null;
  return { payId, amount: url.searchParams.get('amount') ?? '', note: (url.searchParams.get('note') ?? '').slice(0, 140) };
}

export function sendPage({ payId, amount, note }: Code) {
  return `/send?${new URLSearchParams({ to: payId, ...(amount && { amount }), ...(note && { note }) })}`;
}
