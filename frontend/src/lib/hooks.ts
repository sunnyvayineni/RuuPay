'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from './api';
import type { Biller, LedgerEntry, MoneyRequest, Payment, Person, Profile, Wallet } from './types';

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

/** The person with exactly this Pay ID, or null */
export function usePersonByPayId(payId: string | undefined) {
  return useQuery({
    queryKey: ['payId', payId],
    queryFn: async () => (await api<Person[]>(`users/lookup?query=${encodeURIComponent(`${payId}@ruupay`)}`))[0] ?? null,
    enabled: !!payId,
  });
}

export const usePerson = (id: number) => useQuery({ queryKey: ['person', id], queryFn: () => api<Person>(`users/${id}`) });

export const useBillers = () => useQuery({ queryKey: ['billers'], queryFn: () => api<Biller[]>('users/billers'), staleTime: Infinity });

/** To and from me, newest first. Asks again while one is being paid. */
export function useRequests() {
  return useQuery({
    queryKey: ['requests'],
    queryFn: () => api<MoneyRequest[]>('transactions/requests'),
    refetchInterval: ({ state }) => (state.data?.some((request) => request.status === 'PAYING') ? 2000 : false),
  });
}

/** Everyone I exchanged money with, the latest first */
export function useMyPeople() {
  const { data: me } = useProfile();
  const { data: payments } = usePayments();
  const { data: billers } = useBillers();
  if (!me || !payments || !billers) return undefined;
  const names = new Map<number, string>();
  for (const payment of payments) {
    const [id, name] = payment.senderUserId === me.id ? [payment.recipientUserId, payment.recipientName] : [payment.senderUserId, payment.senderName];
    if (!names.has(id) && !billers.some((biller) => biller.id === id)) names.set(id, name);
  }
  return [...names].map(([id, name]) => ({ id, name }));
}

/** Everything that changes when money moves */
export function useRefreshMoney() {
  const client = useQueryClient();
  return useCallback(
    () => Promise.all(['wallet', 'ledger', 'payments', 'requests'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
    [client]
  );
}

export type NewPayment = { recipient: Person | string; amount: number; note: string; idempotencyKey: string; pin: string };

/** Pays someone. Trying again with the same key never pays twice. */
export function useSendMoney() {
  const { data: me } = useProfile();
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: ({ recipient, amount, note, idempotencyKey, pin }: NewPayment) =>
      api<Payment>('transactions/transfer', {
        body: {
          senderUserId: me!.id,
          recipientUserId: typeof recipient === 'string' ? null : recipient.id,
          recipientIdentifier: typeof recipient === 'string' ? recipient : recipient.username,
          amount,
          idempotencyKey,
          pin,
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
