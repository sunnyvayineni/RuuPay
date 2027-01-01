'use client';

import { ChevronRight, HandCoins, QrCode, ScanLine, Search, SendHorizontal } from 'lucide-react';
import Link from 'next/link';
import { Activity } from '@/components/activity';
import { Balance } from '@/components/balance';
import { KINDS, KIND_NAMES } from '@/components/biller-kinds';
import { RequestList, useToPay } from '@/components/request-list';
import { Button } from '@/components/ui/button';
import { Avatar, Empty, Skeleton } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { useLedger, useMyPeople, usePayments, useProfile } from '@/lib/hooks';

const ACTIONS = [
  { href: '/scan', name: 'Scan a code', icon: ScanLine },
  { href: '/send', name: 'Pay someone', icon: SendHorizontal },
  { href: '/requests', name: 'Ask or split', icon: HandCoins },
  { href: '/scan?show=code', name: 'My code', icon: QrCode },
];

const tile = 'flex flex-col items-center gap-1.5 rounded-lg py-2 text-center text-sm leading-tight hover:bg-soft';

export function DashboardPage() {
  const { data: me } = useProfile();
  const { data: entries } = useLedger();
  const { data: payments = [] } = usePayments();
  const people = useMyPeople();
  const toPay = useToPay();

  return (
    <>
      <div className="full-bleed grid grid-cols-1 gap-x-10 gap-y-3 pt-1 pb-4 [--bleed:var(--color-top)] sm:-mt-6 lg:grid-cols-[1fr_24rem] lg:items-center lg:pt-4 lg:pb-6">
        <h1 className="sr-only">Home</h1>
        <div className="flex items-end justify-between gap-4">
          <Balance />
          <Button asChild look="outline" size="sm" className="mb-1 border-ink/40 hover:bg-ink/8 lg:hidden">
            <Link href="/wallet">Add money</Link>
          </Button>
        </div>
        <Link href="/send" className="flex h-11 min-w-0 items-center gap-2.5 rounded-lg bg-surface px-3.5 text-lg text-muted dark:bg-page">
          <Search className="size-5 shrink-0" />
          <span className="truncate">Pay a name or Pay ID</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-2 sm:mt-4 sm:gap-4 lg:grid-cols-[1fr_24rem]">
        <div className="grid grid-cols-1 gap-2 sm:gap-4">
          <Section className="pt-3 pb-2 sm:py-3">
            <ul className="grid grid-cols-4">
              {ACTIONS.map(({ href, name, icon: Icon }) => (
                <li key={name}>
                  <Link href={href} className={tile}>
                    <span className="grid size-12 place-items-center rounded-2xl bg-brand text-on-brand">
                      <Icon className="size-6" strokeWidth={1.9} />
                    </span>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>

          {toPay.length > 0 && (
            <Section>
              <SectionTitle title="Requests for you">
                {toPay.length > 3 && (
                  <Link href="/requests" className="text-brand hover:underline">
                    See all {toPay.length}
                  </Link>
                )}
              </SectionTitle>
              <RequestList requests={toPay.slice(0, 3)} />
            </Section>
          )}

          <Section className="pb-2 sm:pb-3">
            <SectionTitle title="People" />
            {!people ? (
              <Skeleton className="h-20" />
            ) : people.length ? (
              <ul className="-mx-2 grid grid-cols-4 sm:grid-cols-6">
                {people.slice(0, 8).map(({ id, name }, index) => (
                  <li key={id} className={index > 5 ? 'sm:hidden' : undefined}>
                    <Link href={`/people/${id}`} className={tile}>
                      <Avatar name={name} className="size-12 text-lg" />
                      <span className="w-full truncate px-1">{name.split(' ')[0]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nobody yet" text="People you pay or who pay you appear here." />
            )}
          </Section>

          <Section className="pb-2 sm:pb-3">
            <SectionTitle title="Recharge and bills" />
            <ul className="-mx-2 grid grid-cols-3 sm:grid-cols-6">
              {KIND_NAMES.map((kind) => {
                const { icon: Icon, name } = KINDS[kind];
                return (
                  <li key={kind}>
                    <Link href={`/bills?kind=${kind}`} className={tile}>
                      <Icon className="size-7 text-brand" strokeWidth={1.5} />
                      {name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Section>

          {me && !me.recoveryCode && (
            <Section className="p-0 sm:p-0">
              <Link href="/profile" className="flex items-center gap-3 px-4 py-3 hover:bg-soft sm:rounded-lg sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block text-lg leading-snug">Save a recovery code</span>
                  <span className="block text-sm text-muted">You need it if you forget your password.</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted" />
              </Link>
            </Section>
          )}
        </div>

        <Section className="pb-2 sm:pb-3">
          <SectionTitle title="Recent payments">
            <Link href="/ledger" className="text-brand hover:underline">
              See all
            </Link>
          </SectionTitle>
          {!entries || !me ? <Skeleton className="h-64" /> : <Activity entries={entries} payments={payments} myId={me.id} limit={8} />}
        </Section>
      </div>
    </>
  );
}
