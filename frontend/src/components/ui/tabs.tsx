'use client';

import { Tabs as Radix } from 'radix-ui';

type Props<T extends string> = { value: T; onValue: (value: T) => void; options: Record<T, string>; label: string };

/** A row of choices, one of which is underlined */
export function Choice<T extends string>({ value, onValue, options, label }: Props<T>) {
  return (
    <Radix.Root value={value} onValueChange={(next) => onValue(next as T)}>
      <Radix.List aria-label={label} className="flex gap-6 border-b border-line">
        {(Object.keys(options) as T[]).map((option) => (
          <Radix.Trigger
            key={option}
            value={option}
            className="-mb-px h-10 border-b-2 border-transparent text-lg text-muted data-[state=active]:border-brand data-[state=active]:font-semibold data-[state=active]:text-ink"
          >
            {options[option]}
          </Radix.Trigger>
        ))}
      </Radix.List>
    </Radix.Root>
  );
}
