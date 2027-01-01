'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api, messageOf } from '@/lib/api';
import { PinField } from './pin-field';
import { Button } from './ui/button';
import { PasswordField } from './ui/field';
import { ErrorNote } from './ui/misc';

export function SetPin({ onDone }: { onDone?: () => void }) {
  const client = useQueryClient();
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const save = useMutation({
    mutationFn: () => api('users/payment-pin', { method: 'PUT', body: { password, pin } }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Your payment PIN is set');
      onDone?.();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <PinField label="New 4-digit PIN" value={pin} onValue={setPin} autoFocus />
      <PasswordField label="Your password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
      {save.isError && <ErrorNote>{messageOf(save.error)}</ErrorNote>}
      <Button type="submit" size="lg" disabled={pin.length < 4} busy={save.isPending}>
        Save PIN
      </Button>
    </form>
  );
}
