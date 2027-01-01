import type { Metadata } from 'next';
import { RecoverForm } from '@/components/recover-form';

export const metadata: Metadata = { title: 'New password' };

export default function Page() {
  return <RecoverForm />;
}
