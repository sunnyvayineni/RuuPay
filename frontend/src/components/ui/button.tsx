import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const button = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      look: {
        primary: 'bg-brand text-white hover:bg-brand-dark',
        light: 'bg-white text-brand hover:bg-brand-soft',
        outline: 'border border-line bg-surface text-ink hover:bg-soft',
        quiet: 'text-muted hover:bg-soft hover:text-ink',
        glass: 'bg-white/12 text-white hover:bg-white/20',
      },
      size: { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-12 px-6 text-base', icon: 'size-10' },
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
