'use client';

import { ChevronRight, HandCoins, Landmark, LifeBuoy, QrCode, ScanLine, Search } from 'lucide-react';
import Link from 'next/link';
import { Activity } from '@/components/activity';
import { Balance } from '@/components/balance';
import { KINDS, KIND_NAMES } from '@/components/biller-kinds';
import { RequestList, useToPay } from '@/components/request-list';
import { Avatar, Empty, Skeleton } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { useLedger, useMyPeople, usePayments, useProfile } from '@/lib/hooks';

const ACTIONS = [
  { href: '/requests', name: 'Ask or split', icon: HandCoins },
  { href: '/scan?show=code', name: 'My code', icon: QrCode },
  { href: '/wallet', name: 'Add money', icon: Landmark },
];

export function DashboardPage() {
  const { data: me } = useProfile();
  const { data: entries } = useLedger();
  const { data: payments = [] } = usePayments();
  const people = useMyPeople();
  const toPay = useToPay();

  return (
    <>
      <div className="full-bleed -mt-8 grid grid-cols-1 items-end gap-x-16 gap-y-7 pt-4 pb-6 [--bleed:var(--color-top)] lg:-mt-12 lg:grid-cols-2 lg:pt-10 lg:pb-12">
        <div className="min-w-0">
          <h1 className="sr-only">Home</h1>
          <Balance />
          <p className="h-6 text-lg">{me && `${me.payId}@ruupay`}</p>
        </div>
        <div>
          <div className="flex gap-2.5">
            <Link href="/send" className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-lg bg-surface px-4 text-lg text-muted dark:bg-page ring-strong hover:ring-2">
              <Search className="size-5 shrink-0" />
              <span className="truncate">Pay a name or Pay ID</span>
            </Link>
            <Link href="/scan" className="flex h-14 items-center gap-2.5 rounded-lg bg-strong px-5 text-lg font-semibold text-on-strong hover:opacity-90">
              <ScanLine className="size-5.5" /> Scan
            </Link>
          </div>
          <nav aria-label="More" className="mt-3 flex justify-between gap-1 sm:justify-start sm:gap-3">
            {ACTIONS.map(({ href, name, icon: Icon }) => (
              <Link
                key={name}
                href={href}
                className="flex items-center gap-2 rounded-lg py-2.5 font-semibold whitespace-nowrap underline-offset-4 hover:underline max-sm:gap-1.5 sm:pr-3"
              >
                <Icon className="size-5 shrink-0" />
                {name}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:mt-12 lg:grid-cols-2">
        <div className="grid grid-cols-1 gap-10">
          {toPay.length > 0 && (
            <Section className="rounded-xl bg-haldi-soft p-5 pb-2">
              <h2 className="text-xl font-bold">{toPay.length === 1 ? 'Someone asks for money' : `${toPay.length} people ask for money`}</h2>
              <RequestList requests={toPay.slice(0, 3)} />
            </Section>
          )}

          {me && !me.recoveryCode && (
            <Link href="/profile" className="flex items-center gap-4 rounded-xl border border-line p-4 hover:bg-soft">
              <LifeBuoy className="size-7 shrink-0 text-brand" strokeWidth={1.75} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-snug font-semibold">Save a recovery code</span>
                <span className="block text-muted">It opens your wallet if you forget your password.</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted" />
            </Link>
          )}

          <Section>
            <SectionTitle title="People" />
            {!people ? (
              <Skeleton className="h-24" />
            ) : people.length ? (
              <ul className="-mx-2 grid grid-cols-4 gap-y-3 sm:grid-cols-6 lg:grid-cols-5">
                {people.slice(0, 12).map(({ id, name }) => (
                  <li key={id}>
                    <Link href={`/people/${id}`} className="flex flex-col items-center gap-1.5 rounded-lg p-2 text-center font-medium hover:bg-soft">
                      <Avatar name={name} className="size-15 text-xl" />
                      <span className="w-full truncate">{name.split(' ')[0]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nobody yet" text="Pay someone once, and they stay here for the next time." />
            )}
          </Section>

          <Section>
            <SectionTitle title="Recharge and bills" />
            <ul className="-mx-2 grid grid-cols-3">
              {KIND_NAMES.map((kind) => {
                const { icon: Icon, name } = KINDS[kind];
                return (
                  <li key={kind}>
                    <Link href={`/bills?kind=${kind}`} className="flex items-center gap-2.5 rounded-lg px-2 py-3.5 font-medium hover:bg-soft">
                      <Icon className="size-6 shrink-0 text-brand" strokeWidth={1.75} />
                      {name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>

        <Section>
          <SectionTitle title="Latest">
            <Link href="/ledger" className="font-semibold text-brand underline-offset-4 hover:underline">
              See all
            </Link>
          </SectionTitle>
          {!entries || !me ? (
            <Skeleton className="h-64" />
          ) : entries.length || payments.length ? (
            <Activity entries={entries} payments={payments} myId={me.id} limit={7} />
          ) : (
            <Empty title="Nothing here yet" text="Your payments appear here the moment they happen." />
          )}
        </Section>
      </div>
    </>
  );
}
