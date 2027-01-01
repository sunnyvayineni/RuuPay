'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from './api';
import type { Biller, LedgerEntry, MoneyRequest, Notice, Payment, Person, Profile, Session, Wallet } from './types';

export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: () => api<Profile>('me') });

export const useWallet = () => useQuery({ queryKey: ['wallet'], queryFn: () => api<Wallet>('wallet') });

/** Newest first, like all lists from the server */
export const useLedger = () => useQuery({ queryKey: ['ledger'], queryFn: () => api<LedgerEntry[]>('ledger') });

export const usePayments = () => useQuery({ queryKey: ['payments'], queryFn: () => api<Payment[]>('payments') });

/** To and from me */
export const useRequests = () => useQuery({ queryKey: ['requests'], queryFn: () => api<MoneyRequest[]>('requests') });

export const useNotices = () => useQuery({ queryKey: ['notices'], queryFn: () => api<Notice[]>('notices') });

export const useSessions = () => useQuery({ queryKey: ['sessions'], queryFn: () => api<Session[]>('me/sessions') });

export const useBillers = () => useQuery({ queryKey: ['billers'], queryFn: () => api<Biller[]>('billers'), staleTime: Infinity });

const findPeople = (query: string) => api<Person[]>(`people?query=${encodeURIComponent(query)}`);

export function usePeople(text: string) {
  const query = text.trim();
  return useQuery({ queryKey: ['people', query], queryFn: () => findPeople(query), enabled: query.length >= 3, staleTime: 30_000 });
}

/** The person with exactly this Pay ID, or null */
export const usePersonByPayId = (payId: string | undefined) =>
  useQuery({ queryKey: ['payId', payId], queryFn: async () => (await findPeople(`${payId}@ruupay`))[0] ?? null, enabled: !!payId });

export const usePerson = (id: number) => useQuery({ queryKey: ['person', id], queryFn: () => api<Person>(`people/${id}`), staleTime: 60_000 });

/** Everyone I exchanged money with, the latest first */
export function useMyPeople() {
  const { data: me } = useProfile();
  const { data: payments } = usePayments();
  const { data: billers } = useBillers();
  if (!me || !payments || !billers) return undefined;
  const names = new Map<number, string>();
  for (const payment of payments) {
    const [id, name] = payment.senderId === me.id ? [payment.recipientId, payment.recipientName] : [payment.senderId, payment.senderName];
    if (!names.has(id) && !billers.some((biller) => biller.id === id)) names.set(id, name);
  }
  return [...names].map(([id, name]) => ({ id, name }));
}

/** Everything that changes when money moves */
export function useRefreshMoney() {
  const client = useQueryClient();
  return useCallback(
    () => Promise.all(['wallet', 'ledger', 'payments', 'requests', 'notices'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
    [client]
  );
}

export function useMoveMoney(direction: 'add' | 'withdraw') {
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: (body: { amount: number; note: string; key: string }) => api(`wallet/${direction}`, { body }),
    onSettled: refresh,
  });
}

export type Ask = { shares: { person: number; amount: number }[]; note: string };

export function useAsk() {
  const refresh = useRefreshMoney();
  return useMutation({ mutationFn: (body: Ask) => api<MoneyRequest[]>('requests', { body }), onSuccess: refresh });
}
