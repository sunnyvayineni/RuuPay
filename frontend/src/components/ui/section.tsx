import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** One part of a page. Space and headings keep parts apart, not boxes. */
export const Section = ({ className, ...props }: ComponentProps<'section'>) => <section className={cn('min-w-0', className)} {...props} />;

export function SectionTitle({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-bold">{title}</h2>
        {text && <p className="mt-0.5 max-w-prose text-muted">{text}</p>}
      </div>
      {children}
    </header>
  );
}
