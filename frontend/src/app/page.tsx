import { cookies } from 'next/headers';
import Link from 'next/link';
import { CashTable } from '@/components/cash-table';
import { Logo } from '@/components/logo';
import { ServiceStatus } from '@/components/service-status';
import { Button } from '@/components/ui/button';
import { SESSION_COOKIE } from '@/lib/session';

const FEATURES = [
  { title: 'Scan and pay', text: 'Show your code or scan theirs. The name and the amount fill in by themselves.' },
  { title: 'Split the bill', text: 'Dinner for five? Everyone gets their share as a request, and pays it with a tap and a PIN.' },
  { title: 'Recharge and bills', text: 'Mobile, electricity, water, gas, internet and TV in one place.' },
];

const PROMISES = [
  { title: 'You tap twice', text: 'Each payment has its own key, and the same key pays only once.' },
  { title: 'The server crashes', text: 'Both balances and the history are saved together or not at all. Try again, and it is paid once.' },
  { title: 'Someone takes your phone', text: 'Every payment needs your PIN, and the server checks it. After five wrong tries, payments pause.' },
  { title: 'Someone changes your history', text: 'Every entry carries the fingerprint of the one before it. Your browser finds the change.' },
];

export default async function Home() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  return (
    <>
      <div className="bg-top">
        <header className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo />
          <nav className="flex gap-1">
            {signedIn ? (
              <Button asChild>
                <Link href="/dashboard">Open my wallet</Link>
              </Button>
            ) : (
              <>
                <Button asChild look="quiet" className="text-ink hover:bg-ink/8">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild className="max-sm:hidden">
                  <Link href="/register">Create account</Link>
                </Button>
              </>
            )}
          </nav>
        </header>
        <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-12 px-5 pt-8 pb-14 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:pt-12 lg:pb-24">
          <div>
            <h1 className="wide text-[2.9rem] leading-[1.02] font-extrabold [&>span]:text-balance sm:text-6xl lg:text-7xl">
              <span className="block">Earn when you work.</span> <span className="block">Pay when you buy.</span>
            </h1>
            <p className="mt-6 max-w-md text-xl">Lay down the notes, enter your PIN, and the money is there. Every payment goes through exactly once.</p>
            <Button asChild size="lg" className="mt-8 h-14">
              <Link href={signedIn ? '/dashboard' : '/register'}>{signedIn ? 'Open my wallet' : 'Start with ₹25,000 of play money'}</Link>
            </Button>
            <p className="mt-3">This is a demo. No real money, no bank account.</p>
          </div>
          <CashTable />
        </section>
      </div>

      <main>
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <ul className="divide-y divide-line">
            {FEATURES.map(({ title, text }) => (
              <li key={title} className="grid gap-x-16 gap-y-1 py-7 first:pt-0 last:pb-0 md:grid-cols-[1.15fr_1fr] md:items-baseline">
                <h2 className="wide text-3xl font-bold sm:text-5xl">{title}</h2>
                <p className="max-w-md text-lg text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-night text-white">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
            <h2 className="wide max-w-xl text-3xl font-bold sm:text-5xl">What happens when things go wrong</h2>
            <dl className="mt-10 grid gap-x-16 gap-y-9 sm:grid-cols-2">
              {PROMISES.map(({ title, text }) => (
                <div key={title} className="max-w-md">
                  <dt className="text-xl font-bold text-haldi">{title}</dt>
                  <dd className="mt-1 text-lg text-white/85">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <ServiceStatus />
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-8 text-muted sm:px-8">
          A student project built with Rust, PostgreSQL and Next.js. It uses play money only and is not connected with RuPay, UPI or any bank.
        </p>
      </footer>
    </>
  );
}
