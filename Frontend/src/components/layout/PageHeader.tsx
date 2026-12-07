import { useEffect, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** หัวหน้าเพจ เช่น "HOME", "VOTER APPLICATION / Project Dashboard" และปุ่มด้านขวา (ถ้ามี) */
export default function PageHeader({
  title,
  subtitle,
  actions,
  className,
  documentTitle,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** ชื่อบนแท็บเบราว์เซอร์ ถ้าไม่ใส่จะใช้ title (กรณีที่เป็นข้อความ) */
  documentTitle?: string;
}) {
  const tabTitle = documentTitle ?? (typeof title === 'string' ? title : undefined);
  useEffect(() => {
    if (!tabTitle) return;
    const previous = document.title;
    document.title = `${tabTitle} · DueIT`;
    return () => {
      document.title = previous;
    };
  }, [tabTitle]);

  return (
    <header className={cn('mb-8 flex flex-wrap items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-bold tracking-tight break-words text-primary uppercase sm:text-[32px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-xl text-body">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
