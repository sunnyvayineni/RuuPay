import { cn } from '@/lib/cn';

export const NOTES = [50, 100, 200, 500] as const;
export type NoteValue = (typeof NOTES)[number];

const COLORS: Record<NoteValue, string> = { 50: 'bg-note-50', 100: 'bg-note-100', 200: 'bg-note-200', 500: 'bg-note-500' };

/** A drawing of play money. Its size comes from the font size, so it can be as large as needed. */
export function Note({ value, className }: { value: NoteValue; className?: string }) {
  return (
    <span aria-hidden className={cn('relative block h-[2.9em] w-full overflow-hidden rounded-[0.3em] text-left text-night', COLORS[value], className)}>
      <span className="absolute inset-[0.2em] rounded-[0.18em] border border-night/25" />
      <span className="absolute right-[0.5em] bottom-[0.45em] size-[1.1em] rounded-full bg-white/45" />
      <span className="absolute inset-y-0 right-[2em] border-l-[0.12em] border-dashed border-night/25" />
      <span className="wide absolute top-[0.55em] left-[0.5em] leading-none font-bold">₹{value}</span>
    </span>
  );
}
