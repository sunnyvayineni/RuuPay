'use client';

import { ScanLine, Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { payTo, usePay } from '@/components/pay-dialog';
import { ChosenPerson, PersonButton, useSettled } from '@/components/person-field';
import { Button } from '@/components/ui/button';
import { AmountField, Field, inputClass, type Problem } from '@/components/ui/field';
import { Avatar, ErrorNote, PageTitle } from '@/components/ui/misc';
import { Section } from '@/components/ui/section';
import { cn } from '@/lib/cn';
import { leftToday, money, parseAmount } from '@/lib/format';
import { useMyPeople, usePeople, usePerson, usePersonByPayId, useProfile, useWallet } from '@/lib/hooks';
import type { Person } from '@/lib/types';

/** First who, then how much. `to`, `amount` and `note` come from a scanned code or a link */
export function SendPage({ to, amount: amountFromLink = '', note: noteFromLink = '' }: { to?: string; amount?: string; note?: string }) {
  const { data: me } = useProfile();
  const { data: wallet } = useWallet();
  const { data: linked } = usePersonByPayId(to);

  const [person, setPerson] = useState<Person | null>(null);
  const [amountText, setAmountText] = useState(amountFromLink);
  const [note, setNote] = useState(noteFromLink);
  const [problem, setProblem] = useState<Problem>(null);
  const openPayment = usePay();

  useEffect(() => {
    if (linked) setPerson(linked);
    if (linked === null) setProblem({ text: 'This Pay ID doesn’t exist. Ask for a new code.' });
  }, [linked]);

  function review(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    if (!person) return;
    if (person.id === me?.id) return setProblem({ text: 'You can’t pay yourself. Choose someone else.' });
    if (!amount) return setProblem({ text: 'Enter a valid amount, like 250 or 99.50.' });
    if (wallet && amount > wallet.balance) return setProblem({ text: `Your balance is ${money(wallet.balance)}. Try a smaller amount or add money.` });
    if (wallet && amount > leftToday(wallet))
      return setProblem({ text: `You can pay up to ${money(leftToday(wallet))} more today. The daily limit is ${money(wallet.dailyLimit)}.` });
    setProblem(null);
    openPayment(payTo(person, amount, note.trim()), (paid) => {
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
    <div className="mx-auto max-w-md">
      <PageTitle title="Pay" />
      <Section>
        {!person ? (
          <>
            <FindPerson onPerson={choose} />
            {problem && <ErrorNote>{problem.text}</ErrorNote>}
          </>
        ) : (
          <form onSubmit={review} className="grid gap-5">
            <ChosenPerson person={person} onChange={() => choose(null)} />
            <AmountField
              value={amountText}
              onValue={(next) => {
                setAmountText(next);
                setProblem(null);
              }}
              autoFocus={!amountText}
              problem={problem}
            />
            <Field
              label="Note"
              name="note"
              autoComplete="off"
              placeholder="What’s it for? (optional)"
              maxLength={140}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <Button type="submit" size="lg">
              Continue
            </Button>
          </form>
        )}
      </Section>
    </div>
  );
}

/** Recent are one tap away. Everyone else is found by name or Pay ID. */
function FindPerson({ onPerson }: { onPerson: (person: Person) => void }) {
  const id = useId();
  const known = useMyPeople();
  const [text, setText] = useState('');
  const query = useSettled(text);
  const { data: found, isFetching } = usePeople(query);
  const searching = text.trim().length >= 3;

  // On a phone the keyboard would cover the people below
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) input.current?.focus();
  }, []);

  return (
    <>
      <label htmlFor={id} className="mb-1 block text-muted">
        To
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-muted" />
          <input
            ref={input}
            id={id}
            name="person"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Name or Pay ID"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            className={cn(inputClass, 'pl-11')}
          />
        </div>
        <Button asChild size="lg">
          <Link href="/scan">
            <ScanLine /> Scan
          </Link>
        </Button>
      </div>

      <div className="mt-4" aria-live="polite">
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
            <p className="text-lg text-muted">{isFetching || query !== text ? 'Searching…' : 'No match. Check the spelling or scan their QR code.'}</p>
          )
        ) : known?.length ? (
          <>
            <h2 className="mb-1 text-muted">Recent</h2>
            <ul className="-mx-2.5">
              {known.slice(0, 8).map(({ id: knownId, name }) => (
                <li key={knownId}>
                  <KnownPerson id={knownId} name={name} onPerson={onPerson} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-lg text-muted">Type at least 3 letters of a name or Pay ID.</p>
        )}
      </div>
    </>
  );
}

function KnownPerson({ id, name, onPerson }: { id: number; name: string; onPerson: (person: Person) => void }) {
  const { data: person } = usePerson(id);
  if (person) return <PersonButton person={person} onClick={() => onPerson(person)} />;
  return (
    <div className="flex items-center gap-3 px-2.5 py-2">
      <Avatar name={name} />
      <span className="text-lg font-medium">{name}</span>
    </div>
  );
}
