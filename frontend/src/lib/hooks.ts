'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from './api';
import type { LedgerEntry, Payment, Person, Profile, Wallet } from './types';

export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: () => api<Profile>('users/profile') });

export function useWallet() {
  const { data: me } = useProfile();
  return useQuery({
    queryKey: ['wallet'],
    queryFn: () => api<Wallet>(`wallets/user/${me!.id}`),
    enabled: !!me,
  });
}

/** Newest first */
export function useLedger() {
  const { data: wallet } = useWallet();
  return useQuery({
    queryKey: ['ledger'],
    queryFn: () => api<LedgerEntry[]>(`ledger/wallet/${wallet!.id}`),
    enabled: !!wallet,
  });
}

/** Newest first. Asks again while a payment is still waiting. */
export function usePayments() {
  const { data: me } = useProfile();
  return useQuery({
    queryKey: ['payments'],
    queryFn: () => api<Payment[]>(`transactions/user/${me!.id}`),
    enabled: !!me,
    refetchInterval: ({ state }) => (state.data?.some((payment) => payment.status === 'PENDING') ? 2000 : false),
  });
}

export function usePeople(text: string) {
  const { data: me } = useProfile();
  const query = text.trim();
  return useQuery({
    queryKey: ['people', query],
    queryFn: async () => (await api<Person[]>(`users/lookup?query=${encodeURIComponent(query)}`)).filter((p) => p.id !== me?.id),
    enabled: query.length >= 3,
    staleTime: 30_000,
  });
}

/** Everything that changes when money moves */
export function useRefreshMoney() {
  const client = useQueryClient();
  return useCallback(
    () => Promise.all(['wallet', 'ledger', 'payments'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
    [client]
  );
}

export type NewPayment = { recipient: Person | string; amount: number; note: string; idempotencyKey: string };

export function useSendMoney() {
  const { data: me } = useProfile();
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: ({ recipient, amount, note, idempotencyKey }: NewPayment) =>
      api<Payment>('transactions/transfer', {
        body: {
          senderUserId: me!.id,
          recipientUserId: typeof recipient === 'string' ? null : recipient.id,
          recipientIdentifier: typeof recipient === 'string' ? recipient : recipient.username,
          amount,
          idempotencyKey,
          description: note || null,
        },
      }),
    onSettled: refresh,
  });
}

export function useMoveMoney(direction: 'deposit' | 'withdraw') {
  const { data: me } = useProfile();
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: (body: { amount: number; description: string | null; reference: string }) =>
      api<Wallet>(`wallets/${direction}`, { body: { userId: me!.id, ...body } }),
    onSettled: refresh,
  });
}
