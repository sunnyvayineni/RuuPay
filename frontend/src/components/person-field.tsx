'use client';

import { QrCode, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { usePeople } from '@/lib/hooks';
import type { Person } from '@/lib/types';
import { inputClass } from './ui/field';
import { Avatar } from './ui/misc';

/** Waits until the person stops typing */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

type Props = { label: string; person: Person | null; onPerson: (person: Person | null) => void; text: string; onText: (text: string) => void; scan?: boolean };

export function PersonField({ label, person, onPerson, text, onText, scan }: Props) {
  const id = useId();
  const query = useSettled(text);
  const { data: people, isFetching } = usePeople(query);
  const [open, setOpen] = useState(false);

  if (person) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-medium">{label}</p>
        <div className="flex items-center gap-3 rounded-xl border border-brand bg-brand-soft/50 p-2.5">
          <Avatar name={person.fullName} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{person.fullName}</p>
            <p className="truncate text-sm text-muted">{person.payId}@ruupay</p>
          </div>
          <button type="button" onClick={() => onPerson(null)} aria-label="Choose someone else" className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink">
            <X className="size-4.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-4 left-4 size-4 text-muted" />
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
          className={cn(inputClass, 'pl-11', scan && 'pr-12')}
        />
        {scan && (
          <Link href="/scan" aria-label="Scan a code instead" className="absolute top-1 right-1 grid size-10 place-items-center rounded-lg text-brand hover:bg-brand-soft">
            <QrCode className="size-5" />
          </Link>
        )}
      </div>
      {open && text.trim().length >= 3 && (
        <ul className="absolute inset-x-0 top-full z-10 mt-2 max-h-64 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-xl shadow-ink/8">
          {people?.map((found) => (
            <li key={found.id}>
              <button
                type="button"
                onClick={() => {
                  onPerson(found);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-soft"
              >
                <Avatar name={found.fullName} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{found.fullName}</span>
                  <span className="block truncate text-sm text-muted">{found.payId}@ruupay</span>
                </span>
              </button>
            </li>
          ))}
          {!people?.length && (
            <li className="p-3 text-sm text-muted">{isFetching || query !== text ? 'Searching…' : 'No one found. Check the spelling, or scan their code.'}</li>
          )}
        </ul>
      )}
    </div>
  );
}
