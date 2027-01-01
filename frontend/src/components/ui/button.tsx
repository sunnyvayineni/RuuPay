import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const button = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      look: {
        primary: 'bg-brand text-on-brand hover:bg-brand-dark',
        outline: 'border border-ink/25 text-ink hover:border-ink hover:bg-soft',
        quiet: 'text-muted hover:bg-soft hover:text-ink',
        haldi: 'bg-haldi text-night hover:brightness-95',
      },
      size: { sm: 'h-9 px-3.5', md: 'h-10 px-4', lg: 'h-12 px-5 text-lg', icon: 'size-10' },
    },
    defaultVariants: { look: 'primary', size: 'md' },
  }
);

type Props = ComponentProps<'button'> & VariantProps<typeof button> & { asChild?: boolean; busy?: boolean };

export function Button({ className, look, size, asChild, busy, children, disabled, ...props }: Props) {
  if (asChild) {
    return (
      <Slot.Root className={cn(button({ look, size }), className)} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button type="button" className={cn(button({ look, size }), className)} disabled={disabled || busy} aria-busy={busy} {...props}>
      {busy && <LoaderCircle className="animate-spin" />}
      {children}
    </button>
  );
}
