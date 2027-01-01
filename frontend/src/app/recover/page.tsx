import type { Metadata } from 'next';
import { RecoverForm } from '@/components/recover-form';

export const metadata: Metadata = { title: 'Set a new password' };

export default function Page() {
  return <RecoverForm />;
}
