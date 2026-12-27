import { cn } from '@/lib/utils';

type BrandLogoSize = 'sm' | 'md' | 'lg';

interface BrandLogoProps {
  size?: BrandLogoSize;
  framed?: boolean;
  decorative?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'size-8 rounded-xl',
  md: 'size-9 rounded-xl',
  lg: 'size-20 rounded-2xl',
};

const SIZE_PIXELS: Record<BrandLogoSize, number> = {
  sm: 32,
  md: 36,
  lg: 80,
};

export function BrandLogo({
  size = 'md',
  framed = true,
  decorative = false,
  className,
}: BrandLogoProps) {
  const px = SIZE_PIXELS[size];

  return (
    <img
      src="/logo.svg"
      alt={decorative ? '' : 'Logo Si Akoor Sekretariat DPRD Kabupaten Tapin'}
      aria-hidden={decorative ? true : undefined}
      width={px}
      height={px}
      decoding="async"
      className={cn(
        'shrink-0 object-contain',
        SIZE_CLASSES[size],
        framed ? 'border-rule border bg-white p-0.5 shadow-xs' : '',
        className
      )}
    />
  );
}
