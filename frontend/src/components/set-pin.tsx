'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api, messageOf } from '@/lib/api';
import { PinField } from './pin-field';
import { Button } from './ui/button';
import { PasswordField, type Problem } from './ui/field';
import { ErrorNote } from './ui/misc';

export function SetPin({ onDone }: { onDone?: () => void }) {
  const client = useQueryClient();
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  const save = useMutation({
    mutationFn: () => api('me/pin', { method: 'PUT', body: { password, pin } }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['notices'] });
      toast.success('Payment PIN changed');
      onDone?.();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pin.length < 4) return setProblem({ text: 'Choose 4 digits.' });
    save.mutate();
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <PinField
        label="New 4-digit PIN"
        value={pin}
        onValue={(next) => {
          setPin(next);
          setProblem(null);
        }}
        problem={problem}
        autoFocus
      />
      <PasswordField
        label="Your password"
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {save.isError && <ErrorNote>{messageOf(save.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={save.isPending}>
        Save PIN
      </Button>
    </form>
  );
}
