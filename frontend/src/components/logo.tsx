import Link from 'next/link';

/** A rupee sign on a banknote */
export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} translate="no" className="flex h-11 items-center gap-2.5 text-2xl font-extrabold tracking-[-0.03em]">
      <svg viewBox="0 0 42 26" aria-hidden className="h-6 [--mark:var(--color-haldi)] dark:[--mark:var(--color-night)]">
        <rect width="42" height="26" rx="4" className="fill-strong" />
        <path d="M5 6v14M37 6v14" className="stroke-(--mark) opacity-45" strokeWidth="1.5" strokeDasharray="2.5 2" />
        <path
          d="M15.5 6h11M15.5 10.4h11M15.5 6h3.8a4.3 4.3 0 0 1 0 8.6h-3.8l7.6 6.4"
          className="fill-none stroke-(--mark)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      RuuPay
    </Link>
  );
}
