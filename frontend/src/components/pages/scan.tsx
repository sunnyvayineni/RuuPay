'use client';

import { Copy, ImageUp, Share2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { Section } from '@/components/ui/section';
import { Choice } from '@/components/ui/tabs';
import { money, parseAmount } from '@/lib/format';
import { useProfile } from '@/lib/hooks';
import { paymentLink, readCode, sendPage } from '@/lib/qr';
import { buzz } from '@/lib/feel';
import { share } from '@/lib/share';
import { useParam } from '@/lib/use-param';

export function ScanPage() {
  const [view, setView] = useParam('show', ['scan', 'code'] as const);
  return (
    <div className="mx-auto max-w-md">
      <PageTitle title="Scan and pay" />
      <Section className="grid gap-5">
        <Choice label="Scan or show a code" value={view} onValue={setView} options={{ scan: 'Scan', code: 'My QR code' }} />
        {view === 'scan' ? <Scanner /> : <MyCode />}
      </Section>
    </div>
  );
}

const MAX_SIDE = 800;

/** Looks for a QR code in a video frame or a photo */
async function findCode(source: HTMLVideoElement | ImageBitmap, canvas: HTMLCanvasElement) {
  const [width, height] = source instanceof HTMLVideoElement ? [source.videoWidth, source.videoHeight] : [source.width, source.height];
  if (!width) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const { default: jsQR } = await import('jsqr');
  return jsQR(data, canvas.width, canvas.height)?.data ?? null;
}

function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<'starting' | 'on' | 'off'>('starting');
  const [problem, setProblem] = useState<string | null>(null);

  /** Returns true when the code can be paid */
  const use = useCallback(
    (text: string) => {
      const code = readCode(text);
      if (code === 'real-upi') setProblem('This is a real UPI code. RuuPay only works with play money.');
      else if (!code) setProblem('This isn’t a RuuPay code.');
      else {
        buzz(40);
        router.push(sendPage(code));
      }
      return !!code && code !== 'real-upi';
    },
    [router]
  );

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    const canvas = document.createElement('canvas');

    async function run() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      } catch {
        if (!stopped) setCamera('off');
        return;
      }
      if (stopped || !video.current) return stream.getTracks().forEach((track) => track.stop());
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      setCamera('on');
      while (!stopped && video.current) {
        const text = await findCode(video.current, canvas);
        if (!stopped && text && use(text)) return;
        await new Promise((done) => setTimeout(done, 150));
      }
    }

    if (navigator.mediaDevices) run();
    else setCamera('off');
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [use]);

  async function usePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const photo = await createImageBitmap(file).catch(() => null);
    const text = photo && (await findCode(photo, document.createElement('canvas')));
    if (text) use(text);
    else setProblem('We couldn’t find a QR code in this picture.');
  }

  return (
    <div className="grid gap-4">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-night">
        <video ref={video} muted playsInline aria-label="Camera" className="size-full object-cover" />
        {camera === 'on' ? (
          <div aria-hidden className="absolute inset-[16%] rounded-xl shadow-[0_0_0_100vmax_rgb(28_31_79/0.55)] outline-4 outline-haldi" />
        ) : (
          <p className="absolute inset-0 grid place-items-center p-10 text-center text-lg text-white">
            {camera === 'starting' ? 'Starting the camera…' : 'Allow camera access in your browser, or choose a picture of the code.'}
          </p>
        )}
      </div>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <Button asChild look="outline" size="lg">
        <label className="cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
          <ImageUp /> Choose a picture
          <input type="file" accept="image/*" onChange={usePhoto} className="sr-only" />
        </label>
      </Button>
    </div>
  );
}

function MyCode() {
  const { data: me } = useProfile();
  const [amountText, setAmountText] = useState('');
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);

  if (!me || !origin) return <Skeleton className="h-[30rem] rounded-lg" />;
  const amount = parseAmount(amountText);
  const link = paymentLink(origin, { payId: me.payId, amount: amount ? String(amount) : '', note: '' });
  const payId = `${me.payId}@ruupay`;

  async function copy() {
    await navigator.clipboard.writeText(payId);
    toast.success('Pay ID copied');
  }

  return (
    <div className="grid gap-6">
      <section className="text-center">
        <p className="text-xl font-semibold">{me.fullName}</p>
        <button
          type="button"
          onClick={copy}
          className="mt-0.5 inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-lg text-muted hover:bg-soft hover:text-ink active:bg-line"
        >
          {payId} <Copy className="size-4" />
        </button>
        <div data-testid="qr" data-link={link} className="mx-auto mt-4 w-fit rounded-xl border-2 border-haldi bg-white p-5">
          <QRCodeSVG
            value={link}
            size={232}
            level="Q"
            fgColor="#1c1f4f"
            title={`Code to pay ${me.fullName}`}
            imageSettings={{ src: '/icon.svg', width: 44, height: 44, excavate: true }}
          />
        </div>
        <p className="mt-2 h-6 text-lg font-medium tabular-nums">{amount ? `Requesting ${money(amount)}` : ''}</p>
      </section>
      <Field
        label="Set an amount"
        name="amount"
        autoComplete="off"
        placeholder="Optional"
        inputMode="decimal"
        value={amountText}
        onChange={(event) => setAmountText(event.target.value.replace(/[^\d.,]/g, ''))}
      />
      <Button size="lg" onClick={() => share(`Pay ${me.fullName} with RuuPay${amount ? `: ${money(amount)}` : ''}`, link)}>
        <Share2 /> Share link
      </Button>
    </div>
  );
}
