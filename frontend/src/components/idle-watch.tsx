'use client';

import { useEffect, useRef, useState } from 'react';
import { logout } from '@/lib/logout';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';

const SECOND = 1000;
const IDLE = 30 * 60 * SECOND;
const WARNING = 60 * SECOND;

/** Signs out after 30 minutes without a touch, like a bank. All open pages of RuuPay share the same clock. */
export function IdleWatch() {
  const last = useRef(0);
  const [left, setLeft] = useState<number | null>(null);
  const stay = useRef(() => {});

  useEffect(() => {
    const pages = new BroadcastChannel('ruupay-used');
    last.current = Date.now();
    pages.onmessage = () => (last.current = Date.now());

    function used() {
      const now = Date.now();
      // During the warning only its button counts, so a bump of the mouse does not answer it
      if (now - last.current > IDLE - WARNING || now - last.current < SECOND) return;
      last.current = now;
      pages.postMessage(null);
    }
    stay.current = () => {
      last.current = Date.now();
      pages.postMessage(null);
      setLeft(null);
    };

    const timer = setInterval(() => {
      const rest = IDLE - (Date.now() - last.current);
      if (rest <= 0) {
        clearInterval(timer);
        logout('/login?idle');
      } else setLeft(rest <= WARNING ? Math.ceil(rest / SECOND) : null);
    }, SECOND);
    const signs = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;
    signs.forEach((sign) => addEventListener(sign, used, { passive: true, capture: true }));
    return () => {
      clearInterval(timer);
      pages.close();
      signs.forEach((sign) => removeEventListener(sign, used, { capture: true }));
    };
  }, []);

  return (
    <Dialog
      open={left !== null}
      onOpenChange={() => stay.current()}
      title="Are you still there?"
      text={`You will be signed out in ${left ?? 0} ${left === 1 ? 'second' : 'seconds'}.`}
    >
      <div className="flex gap-3">
        <Button look="outline" size="lg" className="flex-1" onClick={() => logout()}>
          Sign out
        </Button>
        <Button size="lg" className="flex-1" onClick={() => stay.current()}>
          Stay signed in
        </Button>
      </div>
    </Dialog>
  );
}
