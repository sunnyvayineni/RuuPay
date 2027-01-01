import { cookies } from 'next/headers';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { ServiceStatus } from '@/components/service-status';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { SESSION_COOKIE } from '@/lib/session';

/** A picture of the real app, taken by docs/pictures.mjs */
function Phone({ name, alt, first, className }: { name: string; alt: string; first?: boolean; className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-[1.9rem] border-[6px] border-night bg-night', className)}>
      <img
        src={`/screens/${name}.webp`}
        alt={alt}
        width={780}
        height={1560}
        {...(first ? { fetchPriority: 'high' } : { loading: 'lazy' })}
        className="block h-auto w-full rounded-[1.4rem]"
      />
    </div>
  );
}

const PARTS = [
  {
    picture: 'split',
    alt: 'A dinner bill of ₹1,800 shared between three friends',
    title: 'Split a bill',
    text: 'Add your friends and enter the total. Each of them gets a request for their share, exact to the paisa.',
  },
  {
    picture: 'pin',
    alt: 'The number pad for the payment PIN',
    title: 'Pay with your PIN',
    text: 'Scan a QR code or find someone by name. You confirm every payment with your 4-digit PIN.',
  },
  {
    picture: 'history',
    alt: 'The payment history, sorted by day',
    title: 'Find any payment later',
    text: 'Search your history, print it or download it. Every entry is verified, so you’d notice if one was changed.',
  },
];

const QUESTIONS = [
  { title: 'Is this real money?', text: 'No, it’s all play money. RuuPay isn’t connected to RuPay, UPI or any bank.' },
  { title: 'What if my internet drops while I’m paying?', text: 'Tap “Try again”. It’s still the same payment, so you won’t be charged twice.' },
  { title: 'What if RuuPay goes down?', text: 'A payment either goes through fully or doesn’t happen at all. Money never leaves you without arriving.' },
  { title: 'What if I forget my password?', text: 'Use your recovery code to set a new one. You can create the code in your profile.' },
];

export default async function Home() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  return (
    <div className="bg-surface">
      <div className="bg-top pt-[env(safe-area-inset-top)]">
        <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Logo />
          {!signedIn && (
            <Link href="/login" className="-mr-3 flex h-11 items-center px-3 text-lg font-medium underline-offset-4 hover:underline active:opacity-60">
              Sign in
            </Link>
          )}
        </header>
        <section className="mx-auto grid max-w-5xl gap-x-12 px-5 pt-8 md:grid-cols-[1fr_19rem] md:pt-14">
          <div className="md:pb-20">
            <h1 className="max-w-lg text-[2.6rem] leading-[1.04] font-extrabold tracking-[-0.035em] text-balance md:text-[3.6rem]">
              Pay friends, split bills and recharge your phone
            </h1>
            <p className="mt-4 max-w-sm text-xl leading-normal">A payment app you can try without real money. Every new account gets ₹25,000 to play with.</p>
            <Button asChild size="lg" className="mt-6">
              <Link href={signedIn ? '/dashboard' : '/register'}>{signedIn ? 'Open my wallet' : 'Create a free account'}</Link>
            </Button>
          </div>
          <div className="mt-10 h-96 overflow-hidden md:mt-0 md:h-auto md:max-h-[31rem]">
            <Phone first name="home" alt="The home page of RuuPay with balance, people and recent payments" className="mx-auto max-w-76" />
          </div>
        </section>
      </div>

      <main className="mx-auto max-w-5xl px-5">
        <ul className="grid gap-x-10 gap-y-14 py-14 md:grid-cols-3 md:py-20">
          {PARTS.map(({ picture, alt, title, text }) => (
            <li key={picture}>
              <h2 className="text-2xl font-bold">{title}</h2>
              <p className="mt-1 mb-6 text-lg text-muted md:min-h-27">{text}</p>
              <Phone name={picture} alt={alt} className="max-w-72" />
            </li>
          ))}
        </ul>

        <section className="border-t border-line py-14 md:grid md:grid-cols-[16rem_1fr] md:py-16">
          <h2 className="mb-6 text-2xl font-bold">Questions</h2>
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
            <a href="https://github.com/sunnyvayineni/RuuPay" className="py-3 text-ink underline underline-offset-4">
              See the code
            </a>
          </p>
          <ServiceStatus />
        </div>
      </footer>
    </div>
  );
}
