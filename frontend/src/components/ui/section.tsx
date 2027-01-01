import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A white block. On a phone it reaches both edges of the screen. */
export const Section = ({ className, ...props }: ComponentProps<'section'>) => (
  <section className={cn('min-w-0 bg-surface p-4 max-sm:-mx-4 sm:rounded-lg sm:p-5', className)} {...props} />
);

export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-xl leading-tight font-semibold">{title}</h2>
      {children}
    </header>
  );
}
