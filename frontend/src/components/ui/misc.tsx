import { CircleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

const tones = {
  good: 'bg-brand-soft text-brand',
  wait: 'bg-marigold-soft text-marigold-ink',
  bad: 'bg-danger-soft text-danger',
  plain: 'bg-soft text-muted',
};

export function Badge({ tone = 'plain', className, ...props }: ComponentProps<'span'> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium [&_svg]:size-3.5', tones[tone], className)}
      {...props}
    />
  );
}

const TINTS = [
  'bg-brand-soft text-brand',
  'bg-marigold-soft text-marigold-ink',
  'bg-[#e4ecf8] text-[#2b4f87]',
  'bg-[#f7e6ea] text-[#8b2f47]',
  'bg-[#ece7f6] text-[#553c8b]',
];

/** The same person always gets the same color */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const tint = TINTS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length];
  return (
    <span
      aria-hidden
      className={cn('grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold', tint, className)}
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
    <p role="alert" className="flex gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Empty({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <span className="mb-3 grid size-12 place-items-center rounded-full bg-soft text-muted [&_svg]:size-5">{icon}</span>
      <p className="font-medium">{title}</p>
      <p className="mt-1 mb-4 max-w-xs text-sm text-muted">{text}</p>
      {children}
    </div>
  );
}

export function PageTitle({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
        <p className="mt-1 text-muted">{text}</p>
      </div>
      {children}
    </header>
  );
}
