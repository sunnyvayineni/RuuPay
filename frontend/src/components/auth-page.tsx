import type { ReactNode } from 'react';
import { Logo } from './logo';
import { Note, NOTES } from './note';

export function AuthPage({ title, text, children, footer }: { title: string; text: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[2fr_3fr]">
      <header className="flex flex-col bg-top px-5 py-5 sm:px-10 lg:py-8">
        <Logo />
        <div aria-hidden className="m-auto grid w-72 max-lg:hidden">
          {NOTES.toReversed().map((value, index) => (
            <span
              key={value}
              className="col-start-1 row-start-1 drop-shadow-md"
              style={{ transform: `translateY(${index * 4.9 - 7.4}rem) rotate(${[-7, 4, -3, 6][index]}deg)` }}
            >
              <Note value={value} className="text-5xl" />
            </span>
          ))}
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-5 py-10">
        <h1 className="wide text-4xl font-bold">{title}</h1>
        <p className="mt-1 mb-8 text-lg text-muted">{text}</p>
        {children}
        <p className="mt-7 text-muted [&_a]:font-semibold [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4">{footer}</p>
      </main>
    </div>
  );
}
