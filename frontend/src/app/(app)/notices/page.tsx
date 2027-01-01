import type { Metadata } from 'next';
import { NoticesPage } from '@/components/pages/notices';

export const metadata: Metadata = { title: 'Notifications' };

export default function Page() {
  return <NoticesPage />;
}
