import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { XIcon } from '../icons';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** กันไม่ให้ปิดด้วย Esc หรือคลิกพื้นหลังระหว่างกำลังบันทึก */
  busy?: boolean;
}

const WIDTHS = { sm: 'max-w-[440px]', md: 'max-w-[640px]', lg: 'max-w-[800px]' };

/**
 * หน้าต่าง modal ใช้ <dialog> ของเบราว์เซอร์ (จัดการ focus และปุ่ม Esc ให้เอง)
 * หน้าตาตาม modal "New Meeting" / "New Project" ใน Figma
 */
export default function Modal({ open, onClose, title, description, children, size = 'md', busy = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // ให้ focus เริ่มที่ช่องกรอกแรก แทนที่จะเป็นปุ่ม ✕
      dialog
        .querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])')
        ?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-[20px] bg-white p-0 text-body shadow-[0_24px_64px_rgb(15_35_70/0.25)]',
        'backdrop:bg-[#0f1c33]/45 backdrop:backdrop-blur-[2px]',
        WIDTHS[size],
      )}
      onCancel={(e) => {
        e.preventDefault();
        if (!busyRef.current) onClose();
      }}
      onMouseDown={(e) => {
        // คลิกที่พื้นหลังจะโดน <dialog> ตรงๆ ใช้เช็กเพื่อปิด modal
        if (e.target === e.currentTarget && !busyRef.current) onClose();
      }}
    >
      <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto px-6 pt-6 pb-7 sm:px-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[26px] leading-tight font-bold text-primary sm:text-[32px]">{title}</h2>
            {description && <p className="mt-1 text-sm text-body">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="-mr-2 rounded-full p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink"
            aria-label="Close"
          >
            <XIcon size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** แถวปุ่ม Create / Cancel ด้านล่างของฟอร์มใน modal */
export function ModalActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mt-7 flex flex-wrap items-center gap-4', className)}>{children}</div>;
}
