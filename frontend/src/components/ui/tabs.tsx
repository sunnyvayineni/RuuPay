'use client';

import { Tabs as Radix } from 'radix-ui';

type Props<T extends string> = { value: T; onValue: (value: T) => void; options: Record<T, string>; label: string };

/** A row of choices, one of which is active */
export function Choice<T extends string>({ value, onValue, options, label }: Props<T>) {
  return (
    <Radix.Root value={value} onValueChange={(next) => onValue(next as T)}>
      <Radix.List aria-label={label} className="inline-flex rounded-lg bg-soft p-1">
        {(Object.keys(options) as T[]).map((option) => (
          <Radix.Trigger
            key={option}
            value={option}
            className="h-10 rounded-md px-4 font-semibold text-muted transition-colors data-[state=active]:bg-strong data-[state=active]:text-on-strong"
          >
            {options[option]}
          </Radix.Trigger>
        ))}
      </Radix.List>
    </Radix.Root>
  );
}
