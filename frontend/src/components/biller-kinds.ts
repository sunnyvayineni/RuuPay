import { Droplets, Flame, Smartphone, Tv, Wifi, Zap, type LucideIcon } from 'lucide-react';
import type { BillerKind } from '@/lib/types';

type Kind = { name: string; icon: LucideIcon; number: string; pattern: string; hint: string; amounts: number[] };

/** What people can pay, and what each company needs to know */
export const KINDS: Record<BillerKind, Kind> = {
  MOBILE: { name: 'Mobile', icon: Smartphone, number: 'Mobile number', pattern: '[6-9]\\d{9}', hint: '10 digits', amounts: [199, 299, 479, 666] },
  ELECTRICITY: {
    name: 'Electricity',
    icon: Zap,
    number: 'Consumer number',
    pattern: '\\d{6,13}',
    hint: '6 to 13 digits. You’ll find it on your bill.',
    amounts: [],
  },
  WATER: { name: 'Water', icon: Droplets, number: 'Consumer number', pattern: '\\d{6,13}', hint: '6 to 13 digits. You’ll find it on your bill.', amounts: [] },
  GAS: { name: 'Gas', icon: Flame, number: 'Customer number', pattern: '\\d{6,13}', hint: '6 to 13 digits. You’ll find it on your bill.', amounts: [] },
  INTERNET: {
    name: 'Internet',
    icon: Wifi,
    number: 'Account number',
    pattern: '\\d{6,13}',
    hint: '6 to 13 digits. You’ll find it on your bill.',
    amounts: [499, 799, 999],
  },
  TV: {
    name: 'TV',
    icon: Tv,
    number: 'Subscriber number',
    pattern: '\\d{6,13}',
    hint: '6 to 13 digits. You’ll find it on your card.',
    amounts: [153, 299, 449],
  },
};

export const KIND_NAMES = Object.keys(KINDS) as BillerKind[];
