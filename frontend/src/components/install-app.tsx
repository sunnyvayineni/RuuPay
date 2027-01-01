'use client';

import { Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from './ui/button';

/** Chrome, Edge and Android offer an install window. Safari has it only in its own menu. */
type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };

let offered: InstallEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offered = event as InstallEvent;
    dispatchEvent(new Event('ruupay-install'));
  });
}

export function InstallApp() {
  const [way, setWay] = useState<'installed' | 'button' | 'apple' | 'menu'>('menu');

  useEffect(() => {
    const look = () => {
      if (matchMedia('(display-mode: standalone)').matches) setWay('installed');
      else if (offered) setWay('button');
      else setWay(/iPhone|iPad/.test(navigator.userAgent) ? 'apple' : 'menu');
    };
    look();
    addEventListener('ruupay-install', look);
    return () => removeEventListener('ruupay-install', look);
  }, []);

  if (way === 'installed') return null;
  return (
    <div className="mt-5">
      <p className="text-muted">Add RuuPay to your home screen</p>
      {way === 'button' ? (
        <Button
          look="outline"
          className="mt-1"
          onClick={async () => {
            const { outcome } = await offered!.prompt();
            offered = null;
            setWay(outcome === 'accepted' ? 'installed' : 'menu');
          }}
        >
          <Smartphone /> Install app
        </Button>
      ) : (
        <p>
          {way === 'apple' ? 'In Safari, tap Share, then “Add to Home Screen”.' : 'Open your browser menu and choose “Install app” or “Add to Home screen”.'}
        </p>
      )}
    </div>
  );
}
