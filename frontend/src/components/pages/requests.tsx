'use client';

import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PersonField } from '@/components/person-field';
import { RequestList, useToPay } from '@/components/request-list';
import { Button } from '@/components/ui/button';
import { AmountField, Field } from '@/components/ui/field';
import { Avatar, Empty, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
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
      <PageTitle title="Requests" text="Ask for money, or split a bill." />
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-2">
        {toPay.length > 0 && (
          <Section className="rounded-xl bg-haldi-soft p-5 pb-2 lg:order-2">
            <h2 className="text-xl font-bold">Waiting for you</h2>
            <RequestList requests={toPay} />
          </Section>
        )}
        <div className="lg:order-1 lg:row-span-2">
          <AskForMoney />
        </div>
        <Section className="lg:order-3">
          <SectionTitle title="Earlier and sent" />
          {!others ? (
            <Skeleton className="h-40" />
          ) : others.length ? (
            <RequestList requests={others} />
          ) : (
            <Empty title="No requests yet" text="What you ask for appears here." />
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
  const [problem, setProblem] = useState<string | null>(null);
  const amount = parseAmount(amountText);
  const shared = people.length > 1;
  const shares = amount && people.length ? split(amount, people.length, shared && withMe) : [];

  function add(person: Person | null) {
    if (!person) return;
    setPeople([...people.filter(({ id }) => id !== person.id), person]);
    setText('');
    setProblem(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const missing = !people.length
      ? 'Choose who you want to ask.'
      : !amount
        ? 'Enter an amount with at most 2 decimals, such as 250 or 99.50.'
        : shares.some((share) => share <= 0)
          ? 'This amount is too small to share.'
          : null;
    setProblem(missing);
    if (missing) return;
    ask.mutate(
      { shares: people.map((person, index) => ({ person: person.id, amount: shares[index] })), note: note.trim() },
      {
        onSuccess: (sent) => {
          toast.success(sent.length > 1 ? `${sent.length} people were asked` : `${sent[0].payerName} was asked for ${money(sent[0].amount)}`);
          setPeople([]);
          setAmountText('');
          setNote('');
        },
      }
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-7">
      <div>
        <PersonField label="From" person={null} onPerson={add} text={text} onText={setText} />
        {people.length > 0 && (
          <ul className="mt-3 grid gap-2" aria-label="People you ask">
            {people.map((person, index) => (
              <li key={person.id} className="flex items-center gap-3.5 rounded-lg bg-haldi-soft p-2.5">
                <Avatar name={person.fullName} className="size-10" />
                <span className="min-w-0 flex-1 truncate text-lg font-semibold">{person.fullName}</span>
                {shared && !!amount && <span className="font-semibold tabular-nums">{money(shares[index])}</span>}
                <button
                  type="button"
                  aria-label={`Remove ${person.fullName}`}
                  onClick={() => setPeople(people.filter(({ id }) => id !== person.id))}
                  className="grid size-10 place-items-center rounded-lg hover:bg-ink/8"
                >
                  <X className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-muted">
          {people.length === 1 ? 'Add more people to split a bill.' : shared ? '' : 'Choose one person, or several to split a bill.'}
        </p>
      </div>
      <AmountField value={amountText} onValue={setAmountText} />
      {shared && (
        <label className="flex cursor-pointer items-center gap-3 text-lg font-medium">
          <input type="checkbox" checked={withMe} onChange={(event) => setWithMe(event.target.checked)} className="size-5.5 accent-brand" />I pay a share too
        </label>
      )}
      <Field label="What is it for?" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
      {(problem || ask.isError) && <ErrorNote>{problem ?? messageOf(ask.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={ask.isPending}>
        {shared ? `Ask ${people.length} people` : 'Ask for money'}
      </Button>
    </form>
  );
}
