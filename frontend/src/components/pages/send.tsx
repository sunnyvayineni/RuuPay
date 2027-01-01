'use client';

import { ScanLine, Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { usePay } from '@/components/pay-dialog';
import { ChosenPerson, PersonButton, useSettled } from '@/components/person-field';
import { Button } from '@/components/ui/button';
import { AmountField, Field, inputClass } from '@/components/ui/field';
import { Avatar, ErrorNote, PageTitle } from '@/components/ui/misc';
import { wasRefused } from '@/lib/api';
import { cn } from '@/lib/cn';
import { money, parseAmount } from '@/lib/format';
import { useMyPeople, usePeople, usePerson, usePersonByPayId, useProfile, useSendMoney, useWallet } from '@/lib/hooks';
import type { Person } from '@/lib/types';

/** First who, then how much. `to`, `amount` and `note` come from a scanned code or a link */
export function SendPage({ to, amount: amountFromLink = '', note: noteFromLink = '' }: { to?: string; amount?: string; note?: string }) {
  const { data: me } = useProfile();
  const { data: wallet } = useWallet();
  const { data: linked } = usePersonByPayId(to);
  const send = useSendMoney();

  const [person, setPerson] = useState<Person | null>(null);
  const [amountText, setAmountText] = useState(amountFromLink);
  const [note, setNote] = useState(noteFromLink);
  const [problem, setProblem] = useState<string | null>(null);
  const openPayment = usePay();
  // The same key pays only once, so trying again after a lost connection is safe
  const key = useRef('');

  useEffect(() => {
    if (linked) setPerson(linked);
    if (linked === null) setProblem('Nobody has this Pay ID. Ask for a new code.');
  }, [linked]);

  function review(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    if (!person) return;
    if (person.id === me?.id) return setProblem('This is your own code. Choose someone else.');
    if (!amount) return setProblem('Enter an amount with at most 2 decimals, such as 250 or 99.50.');
    if (wallet && amount > wallet.balance) return setProblem(`You have ${money(wallet.balance)}. Enter a smaller amount or add money first.`);
    setProblem(null);
    key.current = crypto.randomUUID();
    const order = {
      name: person.fullName,
      detail: `${person.payId}@ruupay`,
      amount,
      note: note.trim(),
      pay: (pin: string) =>
        send.mutateAsync({ recipient: person, amount, note: note.trim(), idempotencyKey: key.current, pin }).catch((error) => {
          if (wasRefused(error)) key.current = crypto.randomUUID(); // a clear no: the next try is a new payment
          throw error;
        }),
    };
    openPayment(order, (paid) => {
      if (!paid) return;
      setPerson(null);
      setAmountText('');
      setNote('');
    });
  }

  function choose(chosen: Person | null) {
    setPerson(chosen);
    setProblem(null);
  }

  return (
    <div className="mx-auto max-w-lg">
      <PageTitle title="Pay" />
      {!person ? (
        <>
          <FindPerson onPerson={choose} />
          {problem && <ErrorNote>{problem}</ErrorNote>}
        </>
      ) : (
        <form onSubmit={review} className="grid gap-7">
          <ChosenPerson person={person} onChange={() => choose(null)} />
          <AmountField value={amountText} onValue={setAmountText} autoFocus={!amountText} />
          <Field label="What is it for?" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
          {problem && <ErrorNote>{problem}</ErrorNote>}
          <Button type="submit" size="lg">
            Continue
          </Button>
        </form>
      )}
    </div>
  );
}

/** People you know are one tap away. Everyone else is found by name or Pay ID. */
function FindPerson({ onPerson }: { onPerson: (person: Person) => void }) {
  const id = useId();
  const known = useMyPeople();
  const [text, setText] = useState('');
  const query = useSettled(text);
  const { data: found, isFetching } = usePeople(query);
  const searching = text.trim().length >= 3;

  return (
    <>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        To
      </label>
      <div className="flex gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-4 left-4 size-5 text-muted" />
          <input id={id} value={text} onChange={(event) => setText(event.target.value)} placeholder="Name or Pay ID" autoComplete="off" autoCapitalize="none" autoFocus className={cn(inputClass, 'pl-12')} />
        </div>
        <Button asChild size="lg">
          <Link href="/scan">
            <ScanLine /> Scan
          </Link>
        </Button>
      </div>

      <div className="mt-6 mb-6" aria-live="polite">
        {searching ? (
          found?.length ? (
            <ul className="-mx-2.5">
              {found.map((person) => (
                <li key={person.id}>
                  <PersonButton person={person} onClick={() => onPerson(person)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-lg text-muted">{isFetching || query !== text ? 'Searching…' : 'No one found. Check the spelling, or scan their code.'}</p>
          )
        ) : known?.length ? (
          <>
            <h2 className="mb-2 text-xl font-bold">People you know</h2>
            <ul className="-mx-2.5">
              {known.slice(0, 8).map(({ id: knownId, name }) => (
                <li key={knownId}>
                  <KnownPerson id={knownId} name={name} onPerson={onPerson} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-lg text-muted">Type at least 3 letters.</p>
        )}
      </div>
    </>
  );
}

function KnownPerson({ id, name, onPerson }: { id: number; name: string; onPerson: (person: Person) => void }) {
  const { data: person } = usePerson(id);
  if (person) return <PersonButton person={person} onClick={() => onPerson(person)} />;
  return (
    <div className="flex items-center gap-3.5 p-2.5">
      <Avatar name={name} className="size-11" />
      <span className="text-lg font-semibold">{name}</span>
    </div>
  );
}
