import { toast } from 'sonner';

/** The share menu of the phone, or the clipboard where there is none */
export async function share(text: string, url?: string) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ text, url }).catch(() => {}); // closed without sharing
    return;
  }
  await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n'));
  toast.success('Copied');
}
