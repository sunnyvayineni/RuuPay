import type { ReactNode } from 'react';
import { Logo } from './logo';

export function AuthPage({ title, text, children, footer }: { title: string; text: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="min-h-dvh max-sm:bg-surface">
      <header className="flex h-14 items-center bg-top px-4 sm:justify-center">
        <Logo />
      </header>
      <main className="mx-auto max-w-sm px-4 py-6 sm:my-10 sm:max-w-100 sm:rounded-lg sm:bg-surface sm:p-7">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mb-5 text-muted">{text}</p>
        {children}
        <p className="mt-5 leading-loose text-muted [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4">{footer}</p>
      </main>
    </div>
  );
}
