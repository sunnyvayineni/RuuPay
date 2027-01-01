'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, LogOut } from 'lucide-react';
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
      <PageTitle title="Profile">
        <Button look="outline" onClick={() => logout()}>
          <LogOut /> Sign out
        </Button>
      </PageTitle>
      {me ? (
        <div className="grid grid-cols-1 items-start gap-x-16 gap-y-12 lg:grid-cols-2">
          <div className="grid grid-cols-1 gap-12">
            <Details me={me} />
            <Look />
          </div>
          <div className="grid grid-cols-1 gap-12">
            <Security me={me} />
            <Devices />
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
  const { submit, busy, error } = useForm('me', { done: 'Saved' });
  return (
    <Section>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={me.fullName} className="size-14 text-lg" />
        <div className="min-w-0">
          <p className="truncate text-xl leading-snug font-bold">{me.fullName}</p>
          <p className="truncate text-muted">{me.payId}@ruupay</p>
        </div>
      </div>
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Full name" name="fullName" defaultValue={me.fullName} autoComplete="name" maxLength={80} required />
        <Field label="Phone" name="phone" type="tel" defaultValue={me.phone ?? ''} placeholder="Optional" autoComplete="tel" maxLength={20} />
        <p className="text-muted">You sign in with {me.email} or your Pay ID.</p>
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
      <SectionTitle title="App" />
      <p className="mb-2 font-medium">Colors</p>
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

function Setting({ name, text, badge, children }: { name: string; text: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0">
      <div className="min-w-48 flex-1">
        <p className="flex items-center gap-2.5 text-lg font-semibold">
          {name} {badge}
        </p>
        <p className="text-muted">{text}</p>
      </div>
      {children}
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
      <ul className="divide-y divide-line">
        <Setting name="Payment PIN" text="4 digits for every payment.">
          <Button look="outline" size="sm" onClick={() => setOpen('pin')}>
            Change PIN
          </Button>
        </Setting>
        <Setting name="Password" text="Changing it signs out your other devices.">
          <Button look="outline" size="sm" onClick={() => setOpen('password')}>
            Change password
          </Button>
        </Setting>
        <Setting
          name="Recovery code"
          text="Opens your wallet if you forget your password."
          badge={<Badge tone={me.recoveryCode ? 'good' : 'wait'}>{me.recoveryCode ? 'Ready' : 'Missing'}</Badge>}
        >
          <Button look={me.recoveryCode ? 'outline' : 'primary'} size="sm" onClick={() => setOpen('recovery')}>
            {me.recoveryCode ? 'New recovery code' : 'Create recovery code'}
          </Button>
        </Setting>
        <Setting
          name="Sign-in code"
          text="6 more digits after your password."
          badge={<Badge tone={me.signInCode ? 'good' : 'plain'}>{me.signInCode ? 'On' : 'Off'}</Badge>}
        >
          <Button look="outline" size="sm" onClick={() => setOpen('code')}>
            {me.signInCode ? 'Turn off code' : 'Set up a code'}
          </Button>
        </Setting>
      </ul>
      <Dialog open={open === 'pin'} onOpenChange={close} title="New payment PIN" text="Do not use your birth year.">
        <SetPin onDone={close} />
      </Dialog>
      <Dialog open={open === 'password'} onOpenChange={close} title="New password">
        <ChangePassword onDone={close} />
      </Dialog>
      <Dialog
        open={open === 'code'}
        onOpenChange={close}
        title={me.signInCode ? 'Turn off the sign-in code' : 'Choose a sign-in code'}
        text={me.signInCode ? undefined : 'You enter these 6 digits after your password.'}
      >
        <SignInCode isOn={me.signInCode} onDone={close} />
      </Dialog>
      <Dialog
        open={open === 'recovery'}
        onOpenChange={close}
        title="Recovery code"
        text="Keep it somewhere safe and away from this device. We show it only once."
      >
        <RecoveryCode onDone={close} />
      </Dialog>
    </Section>
  );
}

const YourPassword = () => <PasswordField label="Your password" name="password" autoComplete="current-password" required />;

function ChangePassword({ onDone }: { onDone: () => void }) {
  const { submit, busy, error } = useForm('me/password', { done: 'Your password is changed', onDone });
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
  const { submit, busy, error } = useForm('me/code', { done: isOn ? 'Sign-in code turned off' : 'Sign-in code turned on', onDone });
  return (
    <form onSubmit={submit} className="grid gap-5">
      {!isOn && (
        <Field
          label="New code"
          name="code"
          inputMode="numeric"
          pattern="\d{6}"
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
      toast.success('The other devices were signed out');
    },
    onError: (error) => toast.error(messageOf(error)),
  });
  return (
    <Section>
      <SectionTitle title="Where you are signed in" />
      {!sessions ? (
        <Skeleton className="h-20" />
      ) : (
        <ul className="divide-y divide-line">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <div>
                <p className="text-lg leading-snug font-semibold">{session.device}</p>
                <p className="text-muted">Signed in: {when(session.createdAt)}</p>
              </div>
              {session.current && <Badge tone="good">This device</Badge>}
            </li>
          ))}
        </ul>
      )}
      {sessions && sessions.length > 1 && (
        <Button look="outline" size="sm" className="mt-3" busy={end.isPending} onClick={() => end.mutate()}>
          Sign out the others
        </Button>
      )}
    </Section>
  );
}
