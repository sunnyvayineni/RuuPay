'use client';

import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PersonField } from '@/components/person-field';
import { RequestList, useToPay } from '@/components/request-list';
import { Button } from '@/components/ui/button';
import { AmountField, Field, type Problem } from '@/components/ui/field';
import { Avatar, Empty, ErrorNote, PageTitle, RowsSkeleton } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { messageOf } from '@/lib/api';
import { money, parseAmount } from '@/lib/format';
import { useAsk, useRequests } from '@/lib/hooks';
import { split } from '@/lib/split';
import type { Person } from '@/lib/types';

export function RequestsPage() {
  const { data: requests } = useRequests();
  const toPay = useToPay();
  const others = requests?.filter((request) => !toPay.includes(request));
  return (
    <>
      <PageTitle title="Requests" />
      <div className="grid grid-cols-1 items-start gap-2 sm:gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
        {toPay.length > 0 && (
          <Section className="lg:order-2">
            <SectionTitle title="Requests for you" />
            <RequestList requests={toPay} />
          </Section>
        )}
        <Section className="lg:order-1 lg:row-span-2">
          <SectionTitle title="Request or split a bill" />
          <AskForMoney />
        </Section>
        <Section className="lg:order-3">
          <SectionTitle title="Sent and past requests" />
          {!others ? (
            <RowsSkeleton rows={3} />
          ) : others.length ? (
            <RequestList requests={others} />
          ) : (
            <Empty title="No requests yet" text="Requests you send will show up here." />
          )}
        </Section>
      </div>
    </>
  );
}

/** One person pays the whole amount. With more people it becomes a shared bill. */
function AskForMoney() {
  const ask = useAsk();
  const [people, setPeople] = useState<Person[]>([]);
  const [text, setText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [withMe, setWithMe] = useState(true);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<{ at: 'person' | 'amount'; text: string } | null>(null);
  const amount = parseAmount(amountText);
  const shared = people.length > 1;
  const shares = amount && people.length ? split(amount, people.length, shared && withMe) : [];

  const at = (field: 'person' | 'amount'): Problem => (problem?.at === field ? problem : null);

  function add(person: Person | null) {
    if (!person) return;
    setPeople([...people.filter(({ id }) => id !== person.id), person]);
    setText('');
    setProblem(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const missing = !people.length
      ? ({ at: 'person', text: 'Choose who to request from.' } as const)
      : !amount
        ? ({ at: 'amount', text: 'Enter a valid amount, like 250 or 99.50.' } as const)
        : shares.some((share) => share <= 0)
          ? ({ at: 'amount', text: 'This amount is too small to split.' } as const)
          : null;
    setProblem(missing);
    if (missing) return;
    ask.mutate(
      { shares: people.map((person, index) => ({ person: person.id, amount: shares[index] })), note: note.trim() },
      {
        onSuccess: (sent) => {
          toast.success(sent.length > 1 ? `Request sent to ${sent.length} people` : `Request sent to ${sent[0].payerName}`);
          setPeople([]);
          setAmountText('');
          setNote('');
        },
      }
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div>
        <PersonField label="From" person={null} onPerson={add} text={text} onText={setText} problem={at('person')} />
        {people.length > 0 && (
          <ul className="mt-2 divide-y divide-line" aria-label="People you ask">
            {people.map((person, index) => (
              <li key={person.id} className="flex items-center gap-3 py-2">
                <Avatar name={person.fullName} className="size-9 text-sm" />
                <span className="min-w-0 flex-1 truncate text-lg">{person.fullName}</span>
                {shared && !!amount && <span className="tabular-nums">{money(shares[index])}</span>}
                <button
                  type="button"
                  aria-label={`Remove ${person.fullName}`}
                  onClick={() => setPeople(people.filter(({ id }) => id !== person.id))}
                  className="grid size-11 place-items-center rounded-lg hover:bg-ink/8 active:bg-ink/15"
                >
                  <X className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1.5 text-sm text-muted">
          {people.length === 1 ? 'Add more people to split it.' : shared ? '' : 'Add one person, or more to split a bill.'}
        </p>
      </div>
      <AmountField
        value={amountText}
        onValue={(next) => {
          setAmountText(next);
          setProblem(null);
        }}
        problem={at('amount')}
      />
      {shared && (
        <label className="flex h-11 cursor-pointer items-center gap-2.5 text-lg">
          <input type="checkbox" checked={withMe} onChange={(event) => setWithMe(event.target.checked)} className="size-5 accent-brand" />
          Include my share
        </label>
      )}
      <Field
        label="Note"
        name="note"
        autoComplete="off"
        placeholder="What’s it for? (optional)"
        maxLength={140}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {ask.isError && <ErrorNote>{messageOf(ask.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={ask.isPending}>
        {shared ? `Request from ${people.length} people` : 'Send request'}
      </Button>
    </form>
  );
}
