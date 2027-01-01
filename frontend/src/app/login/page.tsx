import type { Metadata } from 'next';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; idle?: string }> }) {
  const { next, idle } = await searchParams;
  // Only a page of this website, never another address
  return <LoginForm next={typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/dashboard'} idle={idle !== undefined} />;
}
