'use client';

import { HandCoins, Landmark, QrCode, Receipt, ScanLine, ScrollText, Send, Smartphone, Zap } from 'lucide-react';
import Link from 'next/link';
import { Activity } from '@/components/activity';
import { BalanceCard } from '@/components/balance-card';
import { KINDS, KIND_NAMES } from '@/components/biller-kinds';
import { RequestList, useToPay } from '@/components/request-list';
import { Card, CardHeader } from '@/components/ui/card';
import { Avatar, Empty, Skeleton } from '@/components/ui/misc';
import { useLedger, useMyPeople, usePayments, useProfile } from '@/lib/hooks';

const ACTIONS = [
  { href: '/scan', name: 'Scan code', icon: ScanLine },
  { href: '/send', name: 'Pay someone', icon: Send },
  { href: '/requests', name: 'Ask for money', icon: HandCoins },
  { href: '/scan?show=code', name: 'My code', icon: QrCode },
  { href: '/bills?kind=MOBILE', name: 'Recharge', icon: Smartphone },
  { href: '/bills?kind=ELECTRICITY', name: 'Pay bills', icon: Zap },
  { href: '/wallet', name: 'Add money', icon: Landmark },
  { href: '/ledger', name: 'History', icon: ScrollText },
];

export function DashboardPage() {
  const { data: me } = useProfile();
  const { data: entries } = useLedger();
  const { data: payments = [] } = usePayments();
  const people = useMyPeople();
  const toPay = useToPay();

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
      <div className="grid grid-cols-1 gap-5">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{me ? `Hello, ${me.fullName.split(' ')[0]}` : 'Hello'}</h1>
        <BalanceCard />

        <nav aria-label="What to do" className="grid grid-cols-4 gap-y-5 rounded-card border border-line bg-surface px-2 py-5">
          {ACTIONS.map(({ href, name, icon: Icon }) => (
            <Link key={name} href={href} className="group flex flex-col items-center gap-2 text-center text-xs font-medium sm:text-sm">
              <span className="grid size-13 place-items-center rounded-2xl bg-brand-soft text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                <Icon className="size-6" strokeWidth={1.75} />
              </span>
              {name}
            </Link>
          ))}
        </nav>

        <Card>
          <CardHeader title="People" />
          {!people ? (
            <Skeleton className="h-20" />
          ) : people.length ? (
            <ul className="-m-2 grid grid-cols-4 gap-y-2 sm:grid-cols-6">
              {people.slice(0, 12).map(({ id, name }) => (
                <li key={id}>
                  <Link href={`/people/${id}`} className="flex flex-col items-center gap-2 rounded-xl p-2 text-center text-xs font-medium hover:bg-soft">
                    <Avatar name={name} className="size-13 text-base" />
                    <span className="w-full truncate">{name.split(' ')[0]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              People you pay appear here.{' '}
              <Link href="/send" className="font-medium text-brand underline underline-offset-4">
                Pay the first one
              </Link>
            </p>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:pt-14">
        {toPay.length > 0 && (
          <Card className="border-marigold/50">
            <CardHeader title={toPay.length === 1 ? 'Someone asks for money' : `${toPay.length} people ask for money`} />
            <RequestList requests={toPay.slice(0, 3)} />
          </Card>
        )}

        <Card>
          <CardHeader title="Recharge and bills" />
          <ul className="-m-2 grid grid-cols-3 gap-y-1">
            {KIND_NAMES.map((kind) => {
              const { icon: Icon, name } = KINDS[kind];
              return (
                <li key={kind}>
                  <Link href={`/bills?kind=${kind}`} className="flex flex-col items-center gap-2 rounded-xl p-3 text-xs font-medium hover:bg-soft sm:text-sm">
                    <Icon className="size-6 text-brand" strokeWidth={1.75} />
                    {name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Recent activity">
            <Link href="/ledger" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
              See all
            </Link>
          </CardHeader>
          {!entries || !me ? (
            <div className="grid gap-3">
              {[1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-14" />
              ))}
            </div>
          ) : entries.length || payments.length ? (
            <Activity entries={entries} payments={payments} myId={me.id} limit={6} />
          ) : (
            <Empty icon={<Receipt />} title="Nothing here yet" text="Your payments appear here the moment they happen." />
          )}
        </Card>
      </div>
    </div>
  );
}
