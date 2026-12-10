import { AppConfig } from '@/app/config';
import { cn } from '@/lib/utils';

type BrandLogoSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'h-9 w-9 rounded-xl p-1',
  md: 'h-11 w-11 rounded-2xl p-1.5',
  lg: 'h-14 w-14 rounded-2xl p-1.5',
};

/** Renders the canonical Briefly AI app/tab logo inside a framed surface. */
export function BrandLogo({
  size = 'sm',
  decorative = false,
  className,
}: {
  size?: BrandLogoSize;
  decorative?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden={decorative || undefined}
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)]',
        SIZE_CLASSES[size],
        className,
      )}
    >
      <img
        src="/logo.png"
        alt={decorative ? '' : AppConfig.appName}
        className="h-full w-full object-contain"
      />
    </span>
  );
}
