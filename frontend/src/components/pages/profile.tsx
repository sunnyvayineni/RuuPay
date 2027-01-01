'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Copy, LogOut } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { InstallApp } from '@/components/install-app';
import { SetPin } from '@/components/set-pin';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, PasswordField } from '@/components/ui/field';
import { Avatar, Badge, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { Choice } from '@/components/ui/tabs';
import { api, messageOf } from '@/lib/api';
import { when } from '@/lib/format';
import { useProfile, useSessions } from '@/lib/hooks';
import { logout } from '@/lib/logout';
import { setTheme, THEMES, wantedTheme, type Theme } from '@/lib/theme';
import type { Profile } from '@/lib/types';

export function ProfilePage() {
  const { data: me } = useProfile();
  return (
    <>
      <PageTitle title="Profile" />
      {me ? (
        <div className="grid grid-cols-1 items-start gap-2 sm:gap-4 lg:grid-cols-2">
          <div className="grid grid-cols-1 gap-2 sm:gap-4">
            <Details me={me} />
            <Look />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:gap-4">
            <Security me={me} />
            <Devices />
            <Section className="p-0 sm:p-0">
              <button
                type="button"
                onClick={() => logout()}
                className="flex w-full items-center gap-2.5 px-4 py-3 text-lg text-danger hover:bg-soft active:bg-line sm:rounded-lg sm:px-5"
              >
                <LogOut className="size-4.5" /> Sign out
              </button>
            </Section>
          </div>
        </div>
      ) : (
        <Skeleton className="h-72" />
      )}
    </>
  );
}

/** Sends the fields of a form, and says when it worked */
function useForm(path: string, { method = 'PUT', done, onDone }: { method?: 'PUT' | 'POST'; done: string; onDone?: () => void }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (fields: Record<string, unknown>) => api(path, { method, body: fields }),
    onSuccess: async () => {
      await Promise.all(['profile', 'sessions', 'notices'].map((key) => client.invalidateQueries({ queryKey: [key] })));
      toast.success(done);
      onDone?.();
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };
  return { submit, busy: save.isPending, error: save.isError && <ErrorNote>{messageOf(save.error)}</ErrorNote> };
}

function Details({ me }: { me: Profile }) {
  const { submit, busy, error } = useForm('me', { done: 'Profile saved' });
  return (
    <Section>
      <div className="mb-4 flex items-center gap-3">
        <Avatar name={me.fullName} className="size-12 text-lg" />
        <div className="min-w-0">
          <p className="truncate text-lg leading-snug font-semibold">{me.fullName}</p>
          <p className="truncate text-muted">{me.payId}@ruupay</p>
        </div>
      </div>
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Full name" name="fullName" defaultValue={me.fullName} autoComplete="name" maxLength={80} required />
        <Field label="Phone" name="phone" type="tel" defaultValue={me.phone ?? ''} placeholder="Optional" autoComplete="tel" maxLength={20} />
        <p className="text-muted">Sign in with {me.email} or your Pay ID.</p>
        {error}
        <Button type="submit" busy={busy}>
          Save
        </Button>
      </form>
    </Section>
  );
}

function Look() {
  const [theme, choose] = useState<Theme>('system');
  useEffect(() => choose(wantedTheme()), []);
  return (
    <Section>
      <SectionTitle title="Appearance" />
      <Choice
        label="Colors"
        value={theme}
        onValue={(next) => {
          choose(next);
          setTheme(next);
        }}
        options={THEMES}
      />
      <InstallApp />
    </Section>
  );
}

function Setting({ name, text, state, onClick }: { name: string; text: string; state?: ReactNode; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="-mx-4 flex w-[calc(100%+2rem)] items-center gap-3 px-4 py-3 text-left hover:bg-soft active:bg-line sm:-mx-5 sm:w-[calc(100%+2.5rem)] sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-snug font-medium">{name}</span>
          <span className="block text-sm text-muted">{text}</span>
        </span>
        {state}
        <ChevronRight className="size-5 shrink-0 text-muted" />
      </button>
    </li>
  );
}

type Window = 'password' | 'pin' | 'code' | 'recovery' | null;

function Security({ me }: { me: Profile }) {
  const [open, setOpen] = useState<Window>(null);
  const close = () => setOpen(null);
  return (
    <Section>
      <SectionTitle title="Security" />
      <ul className="-mb-3 divide-y divide-line">
        <Setting name="Payment PIN" text="Asked every time you pay" onClick={() => setOpen('pin')} />
        <Setting name="Change password" text="This also signs out your other devices" onClick={() => setOpen('password')} />
        <Setting
          name="Recovery code"
          text="Lets you in if you forget your password"
          state={<span className={me.recoveryCode ? 'text-good' : 'text-danger'}>{me.recoveryCode ? 'Ready' : 'Not set'}</span>}
          onClick={() => setOpen('recovery')}
        />
        <Setting
          name="Sign-in code"
          text="A 6-digit code after your password"
          state={<span className="text-muted">{me.signInCode ? 'On' : 'Off'}</span>}
          onClick={() => setOpen('code')}
        />
      </ul>
      <Dialog open={open === 'pin'} onOpenChange={close} title="Change payment PIN" text="Avoid birthdays and easy numbers like 1234.">
        <SetPin onDone={close} />
      </Dialog>
      <Dialog open={open === 'password'} onOpenChange={close} title="Change password">
        <ChangePassword onDone={close} />
      </Dialog>
      <Dialog
        open={open === 'code'}
        onOpenChange={close}
        title={me.signInCode ? 'Turn off sign-in code' : 'Set a sign-in code'}
        text={me.signInCode ? undefined : 'You’ll enter it after your password.'}
      >
        <SignInCode isOn={me.signInCode} onDone={close} />
      </Dialog>
      <Dialog open={open === 'recovery'} onOpenChange={close} title="Recovery code" text="You’ll see it only once. Write it down and keep it somewhere safe.">
        <RecoveryCode onDone={close} />
      </Dialog>
    </Section>
  );
}

const YourPassword = () => <PasswordField label="Your password" name="password" autoComplete="current-password" required />;

function ChangePassword({ onDone }: { onDone: () => void }) {
  const { submit, busy, error } = useForm('me/password', { done: 'Password changed', onDone });
  return (
    <form onSubmit={submit} className="grid gap-5">
      <YourPassword />
      <PasswordField label="New password" name="newPassword" autoComplete="new-password" minLength={8} maxLength={128} hint="At least 8 characters" required />
      {error}
      <Button type="submit" size="lg" busy={busy}>
        Save password
      </Button>
    </form>
  );
}

function SignInCode({ isOn, onDone }: { isOn: boolean; onDone: () => void }) {
  const { submit, busy, error } = useForm('me/code', { done: isOn ? 'Sign-in code is off' : 'Sign-in code is on', onDone });
  return (
    <form onSubmit={submit} className="grid gap-5">
      {!isOn && (
        <Field
          label="New code"
          name="code"
          inputMode="numeric"
          pattern="\d{6}"
          title="The code has 6 digits."
          maxLength={6}
          autoComplete="off"
          required
          autoFocus
          className="text-center text-2xl font-semibold tracking-[0.5em]"
        />
      )}
      <YourPassword />
      {error}
      <Button type="submit" size="lg" busy={busy}>
        {isOn ? 'Turn off' : 'Turn on'}
      </Button>
    </form>
  );
}

function RecoveryCode({ onDone }: { onDone: () => void }) {
  const client = useQueryClient();
  const create = useMutation({
    mutationFn: (password: string) => api<{ code: string }>('me/recovery-code', { body: { password } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['profile'] }),
  });

  if (create.isSuccess) {
    const { code } = create.data;
    return (
      <div className="grid gap-5 text-center">
        <p data-testid="recovery-code" className="rounded-lg bg-haldi-soft py-6 text-2xl font-bold tabular-nums sm:text-3xl">
          {code}
        </p>
        <div className="flex gap-3">
          <Button look="outline" size="lg" className="flex-1" onClick={() => navigator.clipboard.writeText(code).then(() => toast.success('Copied'))}>
            <Copy /> Copy
          </Button>
          <Button size="lg" className="flex-1" onClick={onDone}>
            I saved it
          </Button>
        </div>
      </div>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(String(new FormData(event.currentTarget).get('password')));
      }}
      className="grid gap-5"
    >
      <YourPassword />
      {create.isError && <ErrorNote>{messageOf(create.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={create.isPending}>
        Show my code
      </Button>
    </form>
  );
}

function Devices() {
  const client = useQueryClient();
  const { data: sessions } = useSessions();
  const end = useMutation({
    mutationFn: () => api('me/other-sessions', { method: 'DELETE' }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['sessions'] });
      toast.success('Signed out of your other devices');
    },
    onError: (error) => toast.error(messageOf(error)),
  });
  return (
    <Section>
      <SectionTitle title="Your devices" />
      {!sessions ? (
        <Skeleton className="h-20" />
      ) : (
        <ul className="divide-y divide-line">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <div>
                <p className="text-lg leading-snug font-medium">{session.device}</p>
                <p className="text-sm text-muted">Signed in {when(session.createdAt).replace('Today', 'today')}</p>
              </div>
              {session.current && <Badge tone="good">This device</Badge>}
            </li>
          ))}
        </ul>
      )}
      {sessions && sessions.length > 1 && (
        <Button look="outline" size="sm" className="mt-3" busy={end.isPending} onClick={() => end.mutate()}>
          Sign out of other devices
        </Button>
      )}
    </Section>
  );
}
