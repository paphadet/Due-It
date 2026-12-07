import { cn } from '../../lib/cn';

/**
 * รูปแฟ้มแบบกระจกในหน้า Projects: แผ่นหลังสีฟ้ามีแท็บ, กระดาษสีขาว,
 * แผ่นหน้าแบบฝ้า และป้ายชื่อย่อของโปรเจกต์
 */
export default function ProjectFolder({ label, className, muted }: { label: string; className?: string; muted?: boolean }) {
  return (
    <div className={cn('relative h-[130px] w-[152px] shrink-0 select-none', className)} aria-hidden="true">
      {/* แผ่นหลัง + แท็บ */}
      <div className={cn('absolute top-0 left-[10px] h-4 w-[60px] rounded-t-[9px]', muted ? 'bg-[#7f9cc6]' : 'bg-primary')} />
      <div className={cn('absolute top-[10px] left-[10px] h-[62px] w-[134px] rounded-[9px] rounded-tl-none', muted ? 'bg-[#7f9cc6]' : 'bg-primary')} />
      {/* กระดาษ */}
      <div className="absolute top-[20px] left-[22px] h-[46px] w-[112px] rounded-md bg-white" />
      {/* แผ่นหน้าแบบฝ้า */}
      <div
        className="absolute inset-x-0 top-[36px] bottom-0 origin-bottom rounded-[10px] border border-white/70 shadow-[0_8px_18px_rgb(44_100_175/0.18)] backdrop-blur-[3px] [transform:perspective(260px)_rotateX(-9deg)]"
        style={{
          background:
            'radial-gradient(120% 90% at 30% 25%, rgb(255 255 255 / 0.96) 0%, rgb(226 236 250 / 0.9) 45%, rgb(176 204 240 / 0.92) 100%)',
        }}
      />
      {/* ป้ายชื่อ */}
      <div className={cn('absolute top-[80px] -left-[2px] flex h-8 w-[112px] items-center px-2.5', muted ? 'bg-[#6683ad]' : 'bg-primary')}>
        <span className="truncate text-lg font-bold text-white">{label}</span>
      </div>
    </div>
  );
}
