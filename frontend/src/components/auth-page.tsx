import type { ReactNode } from 'react';
import { Logo } from './logo';

export function AuthPage({ title, text, children, footer }: { title: string; text?: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="min-h-dvh pb-[env(safe-area-inset-bottom)] max-sm:bg-surface">
      <header className="flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center bg-top pt-[env(safe-area-inset-top)] px-4 sm:justify-center">
        <Logo />
      </header>
      <main className="mx-auto max-w-sm px-4 py-6 sm:my-10 sm:max-w-100 sm:rounded-lg sm:bg-surface sm:p-7">
        <h1 className="text-3xl font-bold">{title}</h1>
        {text && <p className="mt-1.5 text-lg text-muted">{text}</p>}
        <div className="h-6" />
        {children}
        <p className="mt-5 leading-11 text-muted [&_a]:py-3 [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4">{footer}</p>
      </main>
    </div>
  );
}
