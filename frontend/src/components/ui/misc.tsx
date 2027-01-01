import { CircleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

const tones = {
  good: 'bg-good-soft text-good',
  wait: 'bg-haldi-soft text-haldi-ink',
  bad: 'bg-danger-soft text-danger',
  plain: 'bg-soft text-muted',
};

export function Badge({ tone = 'plain', className, ...props }: ComponentProps<'span'> & { tone?: keyof typeof tones }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-medium [&_svg]:size-3.5', tones[tone], className)} {...props} />
  );
}

const TINTS = ['bg-face-1', 'bg-face-2', 'bg-face-3', 'bg-face-4', 'bg-face-5'];

/** The same person always gets the same color */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const tint = TINTS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length];
  return (
    <span aria-hidden className={cn('grid size-10 shrink-0 place-items-center rounded-full font-semibold text-night', tint, className)}>
      {initials(name)}
    </span>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-pulse rounded-lg bg-soft', className)} />;

/** Rows of people or payments, before they arrive */
export const RowsSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div role="status" aria-label="Loading…">
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="flex animate-pulse items-center gap-3 py-2.5">
        <span className="size-10 shrink-0 rounded-full bg-line" />
        <span className="grid flex-1 gap-2">
          <span className="h-3.5 w-32 max-w-full rounded bg-line" />
          <span className="h-3 w-20 rounded bg-line/70" />
        </span>
        <span className="h-3.5 w-14 rounded bg-line" />
      </div>
    ))}
  </div>
);

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex gap-2 rounded-lg bg-danger-soft px-4 py-3 text-danger">
      <CircleAlert className="mt-1 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="py-3">
      <p className="text-lg font-medium">{title}</p>
      <p className="mt-0.5 max-w-sm text-muted">{text}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** On a phone, the bar at the top shows the title */
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4 lg:mb-5">
      <h1 className="text-2xl font-semibold max-lg:sr-only">{title}</h1>
      <div className="max-lg:mb-2 max-lg:ml-auto empty:hidden">{children}</div>
    </header>
  );
}
