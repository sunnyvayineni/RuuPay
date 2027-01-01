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
    <span
      className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-medium [&_svg]:size-3.5', tones[tone], className)}
      {...props}
    />
  );
}

const TINTS = ['bg-note-50/60', 'bg-note-100/60', 'bg-note-200/50', 'bg-note-500/60', 'bg-haldi/50'];

/** The same person always gets the same color */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const tint = TINTS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length];
  return (
    <span
      aria-hidden
      className={cn('grid size-10 shrink-0 place-items-center rounded-full font-bold text-ink', tint, className)}
    >
      {initials(name)}
    </span>
  );
}

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn('animate-pulse rounded-lg bg-soft', className)} />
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
    <div className="rounded-lg bg-soft p-6">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-0.5 max-w-sm text-muted">{text}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function PageTitle({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="wide text-3xl font-bold sm:text-4xl">{title}</h1>
        {text && <p className="mt-1 text-lg text-muted">{text}</p>}
      </div>
      {children}
    </header>
  );
}
