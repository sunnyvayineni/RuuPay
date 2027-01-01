'use client';

import { useEffect, useState } from 'react';
import { Note, NOTES, type NoteValue } from './note';
import { Button } from './ui/button';

const MOST = 9;
// Where each next note lands, so the table looks the same for everyone
const SPOTS = [
  [6, 12, -6],
  [49, 9, 5],
  [22, 41, 4],
  [51, 58, -7],
  [5, 66, -3],
  [50, 33, 8],
  [26, 20, -4],
  [30, 68, 3],
  [4, 38, 7],
];

/** The idea of the app to try out: lay down notes, and the other person has the money */
export function CashTable() {
  const [notes, setNotes] = useState<NoteValue[]>([500, 200, 100, 50]);
  const [sent, setSent] = useState(false);
  const total = notes.reduce<number>((sum, note) => sum + note, 0);

  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => {
      setSent(false);
      setNotes([]);
    }, 2600);
    return () => clearTimeout(timer);
  }, [sent]);

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative aspect-[5/4] overflow-hidden rounded-xl bg-night dark:bg-page">
        {notes.map((value, index) => {
          const [x, y, turn] = SPOTS[index];
          return (
            <span
              key={index}
              className="absolute w-[43%] transition-transform duration-500 ease-in"
              style={{ left: `${x}%`, top: `${y}%`, transform: sent ? 'translateY(-34rem)' : undefined, transitionDelay: `${index * 50}ms` }}
            >
              <span className="block animate-[lay_0.25s_ease-out]">
                <span className="block drop-shadow-lg" style={{ transform: `rotate(${turn}deg)` }}>
                  <Note value={value} className="text-[1.7rem] sm:text-3xl" />
                </span>
              </span>
            </span>
          );
        })}
        <p role="status" className="absolute inset-0 grid place-items-center p-8 text-center text-2xl font-bold text-white">
          {sent ? (
            <span className="animate-[pop_0.4s_0.6s_ease-out_both]">₹{total.toLocaleString('en-IN')} is with Asha</span>
          ) : (
            !notes.length && 'Tap the notes below'
          )}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2.5">
        {NOTES.map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`Lay down ₹${value}`}
            disabled={sent || notes.length >= MOST}
            onClick={() => setNotes([...notes, value])}
            className="rounded-md shadow-[0_2px_0_rgb(28_31_79/0.35)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-60"
          >
            <Note value={value} className="text-sm sm:text-lg" />
          </button>
        ))}
      </div>
      <Button size="lg" className="mt-4 w-full" disabled={!total || sent} onClick={() => setSent(true)}>
        {total ? `Pay Asha ₹${total.toLocaleString('en-IN')}` : 'Pay Asha'}
      </Button>
    </div>
  );
}
