import type { ReactNode } from 'react';
import { Logo } from './logo';

export function AuthPage({ title, text, children, footer }: { title: string; text: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <Logo />
      </div>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1.5 mb-7 text-muted">{text}</p>
      {children}
      <p className="mt-7 text-sm text-muted [&_a]:font-medium [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4">{footer}</p>
    </main>
  );
}
