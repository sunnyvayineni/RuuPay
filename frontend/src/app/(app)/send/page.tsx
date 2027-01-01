import type { Metadata } from 'next';
import { SendPage } from '@/components/pages/send';

export const metadata: Metadata = { title: 'Send money' };

export default function Page() {
  return <SendPage />;
}
