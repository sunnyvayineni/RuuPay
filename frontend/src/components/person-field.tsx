'use client';

import { Search, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { usePeople } from '@/lib/hooks';
import type { Person } from '@/lib/types';
import { FieldError, inputClass, useFocusOn, type Problem } from './ui/field';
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
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-soft active:bg-line">
      <Avatar name={person.fullName} />
      <span className="min-w-0">
        <span className="block truncate text-lg leading-snug font-medium">{person.fullName}</span>
        <span className="block truncate text-sm text-muted">{person.payId}@ruupay</span>
      </span>
    </button>
  );
}

export function ChosenPerson({ person, onChange }: { person: Person; onChange: () => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-line pb-4">
      <Avatar name={person.fullName} className="size-12 text-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xl leading-snug font-semibold">{person.fullName}</p>
        <p className="truncate text-muted">{person.payId}@ruupay</p>
      </div>
      <button
        type="button"
        onClick={onChange}
        aria-label="Choose someone else"
        className="grid size-11 place-items-center rounded-lg hover:bg-ink/8 active:bg-ink/15"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}

type Props = {
  label: string;
  person: Person | null;
  onPerson: (person: Person | null) => void;
  text: string;
  onText: (text: string) => void;
  problem?: Problem;
};

export function PersonField({ label, person, onPerson, text, onText, problem }: Props) {
  const id = useId();
  const input = useFocusOn<HTMLInputElement>(problem);
  const query = useSettled(text);
  const { data: people, isFetching } = usePeople(query);
  const [open, setOpen] = useState(false);

  if (person) {
    return (
      <div>
        <p className="mb-1 text-muted">{label}</p>
        <ChosenPerson person={person} onChange={() => onPerson(null)} />
      </div>
    );
  }

  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1 block text-muted">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-muted" />
        <input
          ref={input}
          id={id}
          name="person"
          value={text}
          onChange={(event) => {
            onText(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Name or Pay ID"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          aria-invalid={!!problem || undefined}
          aria-describedby={problem ? `${id}-error` : undefined}
          className={cn(inputClass, 'pl-11')}
        />
      </div>
      {problem && <FieldError id={`${id}-error`}>{problem.text}</FieldError>}
      {open && text.trim().length >= 3 && (
        <ul className="absolute inset-x-0 top-full z-10 mt-2 max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-edge bg-surface p-1.5 shadow-xl shadow-ink/15">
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
            <li className="p-3 text-muted">{isFetching || query !== text ? 'Searching…' : 'No match. Check the spelling or scan their QR code.'}</li>
          )}
        </ul>
      )}
    </div>
  );
}
