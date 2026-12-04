import type { ReactNode } from 'react';
import logo from '../../assets/logo.svg';
import bgStripes from '../../assets/bg-stripes.png';

/**
 * Shared shell for the auth screens (Figma "Sign in" / "Sign up"):
 * stripes in the top-left and bottom-right corners, the logo, and a
 * centered 392px column.
 */
export default function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white px-6 py-12">
      <div
        className="pointer-events-none absolute -top-[407px] -left-[384px] flex h-[1130px] w-[1469px] items-center justify-center select-none"
        aria-hidden="true"
      >
        <img src={bgStripes} alt="" className="h-[730px] w-[1298px] max-w-none rotate-160 object-cover opacity-40" />
      </div>
      <div
        className="pointer-events-none absolute -right-[460px] -bottom-[446px] flex h-[1281px] w-[1489px] items-center justify-center select-none"
        aria-hidden="true"
      >
        <img src={bgStripes} alt="" className="h-[730px] w-[1298px] max-w-none -rotate-30 object-cover opacity-40" />
      </div>

      <div className="relative z-10 flex w-[392px] max-w-full flex-col items-center">
        <img src={logo} alt="DueIT" width={120} height={35} className="block h-[35px] w-[120px]" />
        <h1 className="mt-[22px] text-center text-[32px] leading-[48px] font-bold text-body">{title}</h1>
        {children}
      </div>
    </main>
  );
}
