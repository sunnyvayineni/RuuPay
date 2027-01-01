import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="mt-2 mb-6 text-muted">The address may be old or mistyped.</p>
        <Button asChild>
          <Link href="/">Go to the start</Link>
        </Button>
      </div>
    </main>
  );
}
