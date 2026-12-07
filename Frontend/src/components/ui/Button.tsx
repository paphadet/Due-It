// ปุ่มกลางของแอป มีหลายสี (variant) และหลายขนาด
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'outline' | 'navy' | 'ghost' | 'danger' | 'destructive' | 'subtle';
type Size = 'xs' | 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:enabled:bg-primary-hover',
  outline: 'border border-primary bg-white text-primary hover:enabled:bg-primary-50',
  navy: 'bg-navy text-white hover:enabled:bg-navy-hover',
  ghost: 'text-body hover:enabled:bg-surface',
  danger: 'border border-danger/40 bg-white text-danger hover:enabled:bg-danger/5',
  destructive: 'bg-danger text-white hover:enabled:bg-danger/90',
  subtle: 'border border-line bg-white text-navy hover:enabled:bg-surface',
};

const SIZES: Record<Size, string> = {
  xs: 'h-7 gap-1 px-2.5 text-[11px] font-semibold',
  sm: 'h-9 gap-1.5 px-3.5 text-[13px] font-semibold',
  md: 'h-[38px] gap-2 px-5 text-base font-medium',
  lg: 'h-[38px] gap-2 px-6 text-xl font-medium',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** ขอบมนเต็ม (แบบแท็บหรือชิป) แทนมุมโค้ง 8px ปกติ */
  pill?: boolean;
}

/** คืน className ของปุ่ม เอาไปใช้กับ element อื่นได้ เช่น <Link> ที่อยากให้หน้าตาเหมือนปุ่ม */
export function buttonClass({ variant = 'primary', size = 'md', pill = false, className }: Omit<ButtonProps, 'children'> = {}) {
  return cn(
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60',
    pill ? 'rounded-full' : size === 'xs' || size === 'sm' ? 'rounded-md' : 'rounded-[10px]',
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export default function Button({ variant, size, pill, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, pill, className })} {...props} />;
}
