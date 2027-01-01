'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Avatar, Badge, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { api, messageOf } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useProfile } from '@/lib/hooks';
import type { Profile } from '@/lib/types';

export function ProfilePage() {
  const { data: me } = useProfile();
  return (
    <>
      <PageTitle title="Profile" text="Your details and your security." />
      {me ? (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          <Details me={me} />
          <TwoSteps me={me} />
        </div>
      ) : (
        <Skeleton className="h-72 rounded-card" />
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
    <Card>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={me.fullName} className="size-14 text-lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold tracking-tight">{me.fullName}</p>
          <p className="truncate text-sm text-muted">
            @{me.username} · since {shortDate(me.createdAt)}
          </p>
        </div>
      </div>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Full name" name="fullName" defaultValue={me.fullName} autoComplete="name" maxLength={100} required />
        <Field label="Email" name="email" type="email" defaultValue={me.email} autoComplete="email" maxLength={128} required />
        <Field label="Phone" name="phone" type="tel" defaultValue={me.phone ?? ''} placeholder="Optional" autoComplete="tel" maxLength={30} />
        {save.isError && <ErrorNote>{messageOf(save.error)}</ErrorNote>}
        <Button type="submit" busy={save.isPending}>
          Save
        </Button>
      </form>
    </Card>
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
      toast.success(pin === null ? 'PIN turned off' : 'PIN turned on');
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    change.mutate(String(new FormData(event.currentTarget).get('pin')));
  }

  return (
    <Card>
      <CardHeader title="PIN when signing in" text="With a PIN, a stolen password is not enough to open your wallet.">
        <Badge tone={on ? 'good' : 'plain'}>
          {on && <ShieldCheck />}
          {on ? 'On' : 'Off'}
        </Badge>
      </CardHeader>
      <div className="flex flex-wrap gap-3">
        <Button look={on ? 'outline' : 'primary'} onClick={() => setOpen(true)}>
          {on ? 'Change PIN' : 'Set up a PIN'}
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
        title="Choose a PIN"
        text="You enter these 6 digits after your password. A forgotten PIN cannot be reset."
      >
        <form onSubmit={submit} className="grid gap-4">
          <Field label="New PIN" name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="off" required autoFocus className="text-center font-mono text-2xl tracking-[0.5em]" />
          {change.isError && <ErrorNote>{messageOf(change.error)}</ErrorNote>}
          <Button type="submit" size="lg" busy={change.isPending}>
            Turn on
          </Button>
        </form>
      </Dialog>
    </Card>
  );
}
