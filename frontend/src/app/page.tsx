import { cookies } from 'next/headers';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { ServiceStatus } from '@/components/service-status';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { SESSION_COOKIE } from '@/lib/session';

/** A picture of the real app, taken by docs/pictures.mjs */
function Phone({ name, alt, className }: { name: string; alt: string; className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-[1.9rem] border-[6px] border-night bg-night', className)}>
      <img src={`/screens/${name}.webp`} alt={alt} width={780} height={1560} className="block h-auto w-full rounded-[1.4rem]" />
    </div>
  );
}

const PARTS = [
  {
    picture: 'split',
    alt: 'A dinner bill of ₹1,800 shared between three friends',
    title: 'Split a bill',
    text: 'Add the friends who were there and type the total. Everyone gets a request with their share, down to the last paisa.',
  },
  {
    picture: 'pin',
    alt: 'The number pad for the payment PIN',
    title: 'Pay with a PIN',
    text: 'Scan a code, or search a name or Pay ID. Every payment asks for your 4-digit PIN, and five wrong tries pause it for 15 minutes.',
  },
  {
    picture: 'history',
    alt: 'The payment history, sorted by day',
    title: 'Look things up later',
    text: 'The history is sorted by day and can be searched, printed or downloaded. Your browser checks that nobody changed an old entry.',
  },
];

const QUESTIONS = [
  { title: 'Is this real money?', text: 'No. Every account starts with ₹25,000 of play money. RuuPay is not connected with RuPay, UPI or any bank.' },
  { title: 'What if the internet drops while I pay?', text: 'Tap “Try again”. It counts as the same payment, so the money leaves your wallet only once.' },
  { title: 'What if the server crashes?', text: 'A payment is saved completely or not at all. There is no state where money has left you and not arrived.' },
  { title: 'I forgot my password', text: 'Use the recovery code from your profile. Create one on your first day and keep it away from your phone.' },
];

export default async function Home() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  return (
    <div className="bg-surface">
      <div className="bg-top">
        <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Logo />
          {!signedIn && (
            <Link href="/login" className="text-lg font-medium underline-offset-4 hover:underline">
              Sign in
            </Link>
          )}
        </header>
        <section className="mx-auto grid max-w-5xl gap-x-12 px-5 pt-8 md:grid-cols-[1fr_19rem] md:pt-14">
          <div className="md:pb-20">
            <h1 className="max-w-lg text-[2.5rem] leading-[1.08] font-semibold tracking-tight text-balance md:text-[3.25rem]">
              Pay friends, split bills and recharge your phone
            </h1>
            <p className="mt-4 max-w-md text-xl">RuuPay is a practice wallet. You get ₹25,000 of play money and need no bank account.</p>
            <Button asChild size="lg" className="mt-6">
              <Link href={signedIn ? '/dashboard' : '/register'}>{signedIn ? 'Open my wallet' : 'Create a free account'}</Link>
            </Button>
          </div>
          <div className="mt-10 h-96 overflow-hidden md:mt-0 md:h-auto md:max-h-[31rem]">
            <Phone name="home" alt="The home page of RuuPay with balance, people and recent payments" className="mx-auto max-w-76" />
          </div>
        </section>
      </div>

      <main className="mx-auto max-w-5xl px-5">
        <ul className="grid gap-x-10 gap-y-14 py-14 md:grid-cols-3 md:py-20">
          {PARTS.map(({ picture, alt, title, text }) => (
            <li key={picture}>
              <h2 className="text-2xl font-semibold">{title}</h2>
              <p className="mt-1 mb-6 text-lg text-muted md:min-h-27">{text}</p>
              <Phone name={picture} alt={alt} className="max-w-72" />
            </li>
          ))}
        </ul>

        <section className="border-t border-line py-14 md:grid md:grid-cols-[16rem_1fr] md:py-16">
          <h2 className="mb-6 text-2xl font-semibold">Questions</h2>
          <dl className="grid max-w-xl gap-6 text-lg">
            {QUESTIONS.map(({ title, text }) => (
              <div key={title}>
                <dt className="font-semibold">{title}</dt>
                <dd className="text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="bg-page">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-x-10 gap-y-2 px-5 py-8 text-muted">
          <p>
            Made by Srivatsava Vayineni.{' '}
            <a href="https://github.com/sunnyvayineni/RuuPay" className="text-ink underline underline-offset-4">
              See the code
            </a>
          </p>
          <ServiceStatus />
        </div>
      </footer>
    </div>
  );
}
