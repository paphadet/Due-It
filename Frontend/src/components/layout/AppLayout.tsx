import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import logo from '../../assets/logo.svg';
import { cn } from '../../lib/cn';
import FeedbackHost from '../ui/FeedbackHost';
import { Loading } from '../ui/States';
import { XIcon } from '../icons';
import Sidebar from './Sidebar';

/** โครงหน้าหลัก: sidebar + เนื้อหาของหน้า บนจอเล็กกว่า lg sidebar จะกลายเป็นเมนูที่เลื่อนออกมา */
export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="min-h-dvh lg:flex">
      <div className="sticky top-0 hidden h-dvh shrink-0 lg:block">
        <Sidebar />
      </div>

      {/* แถบด้านบนสำหรับจอมือถือ */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-gradient-to-r from-sidebar-top to-sidebar-bottom px-4 lg:hidden">
        <img src={logo} alt="DueIT" className="h-8 w-auto brightness-0 invert" />
        <button
          type="button"
          className="rounded-lg p-2 text-white hover:bg-white/10"
          aria-label="Open menu"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </header>

      <div
        className={cn('fixed inset-0 z-40 lg:hidden', drawerOpen ? 'visible' : 'invisible')}
        aria-hidden={!drawerOpen}
      >
        <div
          className={cn('absolute inset-0 bg-[#0f1c33]/45 transition-opacity', drawerOpen ? 'opacity-100' : 'opacity-0')}
          onClick={() => setDrawerOpen(false)}
        />
        <div
          className={cn(
            'absolute inset-y-0 left-0 transition-transform duration-200',
            drawerOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <Sidebar className="shadow-2xl" />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="absolute top-4 right-4 rounded-full p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="Close menu"
          >
            <XIcon size={20} />
          </button>
        </div>
      </div>

      <main className="min-w-0 flex-1 px-5 pt-8 pb-16 sm:px-8 lg:px-12 lg:pt-[60px] xl:px-[72px]">
        <div className="mx-auto max-w-[1240px]">
          {/* ให้ sidebar ยังแสดงอยู่ระหว่างโหลดโค้ดของหน้าใหม่ */}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      <FeedbackHost />
    </div>
  );
}
