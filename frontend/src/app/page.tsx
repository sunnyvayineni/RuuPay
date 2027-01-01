import { ArrowDownLeft, ArrowUpRight, Ban, HandCoins, Link2, LockKeyhole, ReceiptText, ScanLine, ServerCrash } from 'lucide-react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { ServiceStatus } from '@/components/service-status';
import { Button } from '@/components/ui/button';
import { SESSION_COOKIE } from '@/lib/session';

const FEATURES = [
  { icon: ScanLine, title: 'Scan and pay', text: 'Show your code or scan theirs. The name and amount fill in by themselves.' },
  { icon: HandCoins, title: 'Ask for money', text: 'Send a request for the dinner last night. Your friend pays it with one tap.' },
  { icon: ReceiptText, title: 'Recharge and bills', text: 'Mobile, electricity, water, gas, internet and TV in one place.' },
];

const PROMISES = [
  {
    icon: Ban,
    title: 'Never paid twice',
    text: 'Click twice or lose your connection: each payment has its own key, and the same key pays only once.',
  },
  {
    icon: ServerCrash,
    title: 'Survives a crash',
    text: 'A payment is saved before money moves. If a service stops in the middle, the payment is finished when it is back.',
  },
  {
    icon: LockKeyhole,
    title: 'Your PIN for every payment',
    text: 'The server checks it, never the phone. After five wrong tries, payments pause.',
  },
  {
    icon: Link2,
    title: 'A history you can check',
    text: 'Every entry carries the fingerprint of the one before it. Change one, and your browser finds it.',
  },
];

export default async function Home() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  return (
    <div className="bg-surface">
      <header className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav className="flex gap-2">
          {signedIn ? (
            <Button asChild size="sm">
              <Link href="/dashboard">Open my wallet</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="sm" look="quiet">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Create account</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-20 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:pt-20 lg:pb-28">
          <div>
            <h1 className="text-5xl leading-[1.04] font-semibold tracking-tighter sm:text-6xl lg:text-7xl">
              Earn when you work. <span className="text-brand">Pay when you buy.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted">
              Send money with a name or a code, and see it arrive at once. Every payment goes through exactly once, even when something breaks on
              the way.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={signedIn ? '/dashboard' : '/register'}>{signedIn ? 'Open my wallet' : 'Start with ₹25,000 of play money'}</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted">This is a demo. No real money, no bank account.</p>
          </div>
          <Example />
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 sm:px-8 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon className="size-8 text-brand" strokeWidth={1.5} />
              <h2 className="mt-4 text-xl font-semibold tracking-tight">{title}</h2>
              <p className="mt-1.5 text-muted">{text}</p>
            </div>
          ))}
        </section>

        <section className="border-y border-line bg-page">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <h2 className="text-3xl font-semibold tracking-tight text-balance">What happens when things go wrong</h2>
            <div className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
              {PROMISES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 max-w-sm text-muted">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <ServiceStatus />
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-8 text-sm text-muted sm:px-8">
          A student project built with Spring Boot, PostgreSQL and Next.js. It uses play money only and is not connected with RuPay, UPI or any bank.
        </p>
      </footer>
    </div>
  );
}

/** One day of money coming in and going out */
function Example() {
  const rows = [
    { credit: true, title: 'Salary', note: 'You worked', amount: '+₹32,000' },
    { credit: false, title: 'Groceries', note: 'You bought', amount: '−₹1,240' },
    { credit: true, title: 'Weekend job', note: 'You worked', amount: '+₹2,500' },
    { credit: false, title: 'Movie tickets', note: 'You bought', amount: '−₹640' },
  ];
  return (
    <div aria-hidden className="mx-auto w-full max-w-sm">
      <div className="rounded-3xl bg-brand p-6 pb-14 text-white">
        <p className="text-sm text-white/75">Balance</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">₹32,620</p>
      </div>
      <ul className="mx-4 -mt-8 divide-y divide-line rounded-3xl border border-line bg-surface px-5 py-2 shadow-xl shadow-ink/5">
        {rows.map(({ credit, title, note, amount }) => (
          <li key={title} className="flex items-center gap-3 py-3.5">
            <span className={`grid size-9 place-items-center rounded-full ${credit ? 'bg-brand-soft text-brand' : 'bg-marigold-soft text-marigold-ink'}`}>
              {credit ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-xs text-muted">{note}</span>
            </span>
            <span className={`text-sm font-semibold tabular-nums ${credit ? 'text-brand' : ''}`}>{amount}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
