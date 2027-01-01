'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import type { FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import { AuthPage } from './auth-page';
import { Button } from './ui/button';
import { Field, PasswordField } from './ui/field';
import { ErrorNote } from './ui/misc';

export function RecoverForm() {
  const recover = useMutation({ mutationFn: (fields: Record<string, unknown>) => api('auth/recover', { body: fields }) });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    recover.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  if (recover.isSuccess) {
    return (
      <AuthPage
        title="Password changed"
        text="We signed you out everywhere and turned off your sign-in code. Remember to create a new recovery code in your profile."
        footer=""
      >
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Sign in</Link>
        </Button>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Set a new password" text="Enter the recovery code you saved from your profile." footer={<Link href="/login">Back to sign in</Link>}>
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Email or Pay ID" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        <Field
          label="Recovery code"
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABCD-EFGH-JKLM-NPQR"
          maxLength={24}
          required
          className="tabular-nums"
        />
        <PasswordField
          label="New password"
          name="newPassword"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          hint="At least 8 characters"
        />
        {recover.isError && <ErrorNote>{messageOf(recover.error)}</ErrorNote>}
        <Button type="submit" size="lg" busy={recover.isPending}>
          Save password
        </Button>
      </form>
    </AuthPage>
  );
}
