// ช่องกรอกและปุ่มที่ใช้ในหน้า Sign in / Sign up
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

/** ช่องกรอกสีเทาขนาดใหญ่ในหน้าล็อกอิน/สมัคร */
export function TextField({ label, error, className, ...inputProps }: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={cn('flex w-full flex-col', className)}>
      <label htmlFor={id} className="flex h-9 items-center text-xl font-medium text-body">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          'h-[50px] w-full rounded-[10px] border border-transparent bg-field px-4 text-base text-[#333] outline-none transition-shadow',
          'focus:border-primary focus:ring-3 focus:ring-primary/15',
          error && 'border-danger',
        )}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="mt-1.5 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** ปุ่มหลักแบบขอบมน (Figma "Component 2") */
export function PillButton({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        'mt-7 inline-flex items-center justify-center rounded-full bg-primary px-[50px] py-[7px] text-xl font-medium whitespace-nowrap text-white transition-colors',
        'hover:enabled:bg-primary-hover disabled:cursor-progress disabled:opacity-70',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** ข้อความแจ้ง error หรือข้อมูลในฟอร์ม */
export function FormMessage({ tone = 'error', children }: { tone?: 'error' | 'notice'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('mt-5 w-full text-center text-sm', tone === 'error' ? 'text-danger' : 'text-primary')}
    >
      {children}
    </p>
  );
}

export const authSwitchClass =
  'mt-[17px] text-center text-sm whitespace-pre text-body [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2';
