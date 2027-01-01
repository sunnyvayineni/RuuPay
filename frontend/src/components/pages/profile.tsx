'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { SetPin } from '@/components/set-pin';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Avatar, Badge, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { api, messageOf } from '@/lib/api';
import { useProfile } from '@/lib/hooks';
import type { Profile } from '@/lib/types';

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.assign('/login'); // a full load also clears the data of this account
}

export function ProfilePage() {
  const { data: me } = useProfile();
  return (
    <>
      <PageTitle title="Profile">
        <Button look="outline" onClick={logout}>
          <LogOut /> Sign out
        </Button>
      </PageTitle>
      {me ? (
        <div className="grid grid-cols-1 items-start gap-x-16 gap-y-12 lg:grid-cols-2">
          <Details me={me} />
          <div className="grid grid-cols-1 gap-12">
            <PaymentPin me={me} />
            <TwoSteps me={me} />
          </div>
        </div>
      ) : (
        <Skeleton className="h-72 rounded-lg" />
      )}
    </>
  );
}

function Details({ me }: { me: Profile }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (fields: Record<string, unknown>) => api<Profile>(`users/${me.id}`, { method: 'PUT', body: fields }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Saved');
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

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
        <Field label="Full name" name="fullName" defaultValue={me.fullName} autoComplete="name" maxLength={100} required />
        <Field label="Email" name="email" type="email" defaultValue={me.email} autoComplete="email" maxLength={128} required />
        <Field label="Phone" name="phone" type="tel" defaultValue={me.phone ?? ''} placeholder="Optional" autoComplete="tel" maxLength={30} />
        {save.isError && <ErrorNote>{messageOf(save.error)}</ErrorNote>}
        <Button type="submit" busy={save.isPending}>
          Save
        </Button>
      </form>
    </Section>
  );
}

function PaymentPin({ me }: { me: Profile }) {
  const [open, setOpen] = useState(false);
  return (
    <Section>
      <SectionTitle title="Payment PIN" text="Every payment needs these 4 digits. After five wrong tries, payments pause for 15 minutes.">
        <Badge tone={me.paymentPinSet ? 'good' : 'wait'}>{me.paymentPinSet ? 'Set' : 'Missing'}</Badge>
      </SectionTitle>
      <Button look={me.paymentPinSet ? 'outline' : 'primary'} onClick={() => setOpen(true)}>
        {me.paymentPinSet ? 'Change payment PIN' : 'Set up payment PIN'}
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="Payment PIN" text="Do not use your birth year or 1234.">
        <SetPin onDone={() => setOpen(false)} />
      </Dialog>
    </Section>
  );
}

function TwoSteps({ me }: { me: Profile }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const on = !!me.twoFactorEnabled;
  const change = useMutation({
    mutationFn: (pin: string | null) => api('users/2fa/setup', { body: { userId: me.id, enable2fa: pin !== null, pin } }),
    onSuccess: async (_, pin) => {
      await client.invalidateQueries({ queryKey: ['profile'] });
      setOpen(false);
      toast.success(pin === null ? 'Sign-in code turned off' : 'Sign-in code turned on');
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    change.mutate(String(new FormData(event.currentTarget).get('pin')));
  }

  return (
    <Section>
      <SectionTitle title="Code when signing in" text="With a second code, a stolen password is not enough to open your wallet.">
        <Badge tone={on ? 'good' : 'plain'}>
          {on && <ShieldCheck />}
          {on ? 'On' : 'Off'}
        </Badge>
      </SectionTitle>
      <div className="flex flex-wrap gap-3">
        <Button look={on ? 'outline' : 'primary'} onClick={() => setOpen(true)}>
          {on ? 'Change code' : 'Set up a code'}
        </Button>
        {on && (
          <Button look="quiet" onClick={() => change.mutate(null)} busy={change.isPending && !open}>
            Turn off
          </Button>
        )}
      </div>
      {change.isError && !open && (
        <div className="mt-4">
          <ErrorNote>{messageOf(change.error)}</ErrorNote>
        </div>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          change.reset();
          setOpen(next);
        }}
        title="Choose a sign-in code"
        text="You enter these 6 digits after your password. A forgotten code cannot be reset."
      >
        <form onSubmit={submit} className="grid gap-4">
          <Field label="New code" name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="off" required autoFocus className="text-center text-2xl font-semibold tracking-[0.5em]" />
          {change.isError && <ErrorNote>{messageOf(change.error)}</ErrorNote>}
          <Button type="submit" size="lg" busy={change.isPending}>
            Turn on
          </Button>
        </form>
      </Dialog>
    </Section>
  );
}
