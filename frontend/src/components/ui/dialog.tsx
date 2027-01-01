'use client';

import { X } from 'lucide-react';
import { Dialog as Radix } from 'radix-ui';
import type { ReactNode } from 'react';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; text?: string; children: ReactNode };

/** Slides up from the bottom on a phone, and sits in the middle on larger screens */
export function Dialog({ open, onOpenChange, title, text, children }: Props) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Radix.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-surface p-6 pb-8 shadow-2xl focus:outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-1/2 sm:rounded-3xl"
        >
          <Radix.Title className="pr-10 text-lg font-semibold tracking-tight">{title}</Radix.Title>
          {text && <p className="mt-1 text-sm text-muted">{text}</p>}
          <div className="mt-5">{children}</div>
          <Radix.Close aria-label="Close" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full text-muted hover:bg-soft">
            <X className="size-5" />
          </Radix.Close>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
