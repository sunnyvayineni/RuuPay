'use client';

import { X } from 'lucide-react';
import { Dialog as Radix } from 'radix-ui';
import { useRef, type PointerEvent, type ReactNode } from 'react';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; text?: string | null; children: ReactNode };

/** On a phone, pulling the top of the sheet down closes it, like every other sheet there */
function usePullDown(close: () => void) {
  const sheet = useRef<HTMLDivElement>(null);
  const start = useRef<{ y: number; time: number } | null>(null);
  const pulled = (event: PointerEvent) => Math.max(0, event.clientY - (start.current?.y ?? event.clientY));

  function onPointerDown(event: PointerEvent) {
    if (matchMedia('(width >= 40rem)').matches) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { y: event.clientY, time: event.timeStamp };
  }
  function onPointerMove(event: PointerEvent) {
    if (!start.current || !sheet.current) return;
    sheet.current.style.transition = 'none'; // it stays under the finger
    sheet.current.style.translate = `0 ${pulled(event)}px`;
  }
  function onPointerEnd(event: PointerEvent) {
    if (!start.current || !sheet.current) return;
    const distance = pulled(event);
    const fast = distance / Math.max(1, event.timeStamp - start.current.time) > 0.5;
    start.current = null;
    sheet.current.style.transition = '';
    if (event.type === 'pointerup' && (distance > sheet.current.offsetHeight / 4 || (fast && distance > 30))) close();
    // Goes back up if it stays open, for example because a payment is on its way
    setTimeout(() => sheet.current?.dataset.state === 'open' && (sheet.current.style.translate = ''), 50);
  }
  return { sheet, grip: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd } };
}

/** Slides up from the bottom on a phone, and sits in the middle on larger screens */
export function Dialog({ open, onOpenChange, title, text, children }: Props) {
  const { sheet, grip } = usePullDown(() => onOpenChange(false));
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-black/60 data-[state=closed]:animate-[fade-out_0.2s_forwards] data-[state=open]:animate-[fade-in_0.2s]" />
        <Radix.Content
          ref={sheet}
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl transition-[translate] focus:outline-none max-sm:data-[state=closed]:animate-[sheet-out_0.2s_ease-in_forwards] max-sm:data-[state=open]:animate-[sheet-in_0.32s_cubic-bezier(0.2,0.85,0.25,1)] sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-1/2 sm:rounded-xl sm:pb-5 sm:data-[state=closed]:animate-[vanish_0.15s_ease-in_forwards] sm:data-[state=open]:animate-[appear_0.18s_ease-out]"
        >
          <div {...grip} className="-mx-5 -mt-5 px-5 pt-2 max-sm:touch-none sm:pt-5">
            <span aria-hidden className="mx-auto mb-2.5 block h-1 w-9 rounded-full bg-edge/60 sm:hidden" />
            <Radix.Title className="pr-11 text-xl leading-7 font-semibold">{title}</Radix.Title>
            {text && <p className="mt-1 text-muted">{text}</p>}
          </div>
          <div className="mt-5">{children}</div>
          <Radix.Close
            aria-label="Close"
            className="absolute top-3.5 right-3 grid size-11 place-items-center rounded-full text-muted hover:bg-soft active:bg-line sm:top-3"
          >
            <X className="size-5" />
          </Radix.Close>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
