import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" aria-hidden className="size-8">
        <rect width="32" height="32" rx="9" className="fill-brand" />
        <path
          d="M10 8.5h12M10 13h12M10 8.5h4.2a4.6 4.6 0 0 1 0 9.2H10l8.2 7.3"
          className="fill-none stroke-white"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="25" r="3.2" className="fill-marigold" />
      </svg>
      RupeePay
    </Link>
  );
}
