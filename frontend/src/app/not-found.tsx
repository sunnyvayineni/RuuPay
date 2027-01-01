import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="wide text-4xl font-bold">This page does not exist</h1>
        <p className="mt-2 mb-6 text-lg text-muted">The address may be old or mistyped.</p>
        <Button asChild>
          <Link href="/">Go to the start</Link>
        </Button>
      </div>
    </main>
  );
}
