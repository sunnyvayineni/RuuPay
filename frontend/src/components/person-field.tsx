'use client';

import { Search, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { usePeople } from '@/lib/hooks';
import type { Person } from '@/lib/types';
import { inputClass } from './ui/field';
import { Avatar } from './ui/misc';

/** Waits until the person stops typing */
export function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

export function PersonButton({ person, onClick }: { person: Person; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3.5 rounded-lg p-2.5 text-left hover:bg-soft">
      <Avatar name={person.fullName} className="size-11" />
      <span className="min-w-0">
        <span className="block truncate text-lg leading-snug font-semibold">{person.fullName}</span>
        <span className="block truncate text-muted">{person.payId}@ruupay</span>
      </span>
    </button>
  );
}

export function ChosenPerson({ person, onChange }: { person: Person; onChange: () => void }) {
  return (
    <div className="flex items-center gap-3.5 rounded-lg bg-haldi-soft p-3">
      <Avatar name={person.fullName} className="size-11 bg-white" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg leading-snug font-semibold">{person.fullName}</p>
        <p className="truncate text-muted">{person.payId}@ruupay</p>
      </div>
      <button type="button" onClick={onChange} aria-label="Choose someone else" className="grid size-11 place-items-center rounded-lg hover:bg-ink/8">
        <X className="size-5" />
      </button>
    </div>
  );
}

type Props = { label: string; person: Person | null; onPerson: (person: Person | null) => void; text: string; onText: (text: string) => void };

export function PersonField({ label, person, onPerson, text, onText }: Props) {
  const id = useId();
  const query = useSettled(text);
  const { data: people, isFetching } = usePeople(query);
  const [open, setOpen] = useState(false);

  if (person) {
    return (
      <div>
        <p className="mb-1.5 font-medium">{label}</p>
        <ChosenPerson person={person} onChange={() => onPerson(null)} />
      </div>
    );
  }

  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-4 left-4 size-5 text-muted" />
        <input
          id={id}
          value={text}
          onChange={(event) => {
            onText(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Name or Pay ID"
          autoComplete="off"
          autoCapitalize="none"
          className={cn(inputClass, 'pl-12')}
        />
      </div>
      {open && text.trim().length >= 3 && (
        <ul className="absolute inset-x-0 top-full z-10 mt-2 max-h-64 overflow-y-auto rounded-lg border border-ink/25 bg-surface p-1.5 shadow-xl shadow-ink/15">
          {people?.map((found) => (
            <li key={found.id}>
              <PersonButton
                person={found}
                onClick={() => {
                  onPerson(found);
                  setOpen(false);
                }}
              />
            </li>
          ))}
          {!people?.length && (
            <li className="p-3 text-muted">{isFetching || query !== text ? 'Searching…' : 'No one found. Check the spelling, or scan their code.'}</li>
          )}
        </ul>
      )}
    </div>
  );
}
