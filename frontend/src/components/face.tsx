'use client';

import { cn } from '@/lib/cn';
import { useBillers } from '@/lib/hooks';
import { KINDS } from './biller-kinds';
import { Avatar } from './ui/misc';

/** People have initials, and companies the sign of what they sell */
export function Face({ id, name, className }: { id: number; name: string; className?: string }) {
  const kind = useBillers().data?.find((biller) => biller.id === id)?.billerKind;
  if (!kind) return <Avatar name={name} className={className} />;
  const { icon: Icon } = KINDS[kind];
  return (
    <span aria-hidden className={cn('grid size-10 shrink-0 place-items-center rounded-lg border border-line text-brand', className)}>
      <Icon className="size-1/2" strokeWidth={1.75} />
    </span>
  );
}
