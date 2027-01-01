import type { Wallet } from './types';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const short = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const full = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

/** Whole rupees without .00 */
export const money = (value: number) => (Number.isInteger(value) ? short : inr).format(value);
/** Always with paise, in two parts */
export const exactMoney = (value: number) => inr.format(value).split(/(?=\.)/);
export const shortMoney = (value: number) => short.format(value);
export const dateAndTime = (value: string) => full.format(new Date(value));
export const shortDate = (value: string) => day.format(new Date(value));
export const shortTime = (value: string) => time.format(new Date(value));

export function when(value: string) {
  const date = new Date(value);
  return date.toDateString() === new Date().toDateString() ? `Today, ${time.format(date)}` : `${day.format(date)}, ${time.format(date)}`;
}

const longDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export function dayName(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  return date.toDateString() === yesterday.toDateString() ? 'Yesterday' : longDay.format(date);
}

/** The amount in a text field, or null if it is not a valid one. */
export function parseAmount(text: string) {
  const plain = text.replaceAll(',', '').trim();
  const value = Number(plain);
  return /^\d{1,12}(\.\d{1,2})?$/.test(plain) && value > 0 ? value : null;
}

/** What the daily limit still allows */
export const leftToday = ({ dailyLimit, paidToday }: Pick<Wallet, 'dailyLimit' | 'paidToday'>) => Math.max(0, Math.round((dailyLimit - paidToday) * 100) / 100);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
