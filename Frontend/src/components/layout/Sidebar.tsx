import { useState, type ComponentType } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.svg';
import { useAuth, useUser } from '../../features/auth/AuthContext';
import { useUnreadCount } from '../../features/notifications/hooks';
import ProfileModal from '../../features/profile/ProfileModal';
import { cn } from '../../lib/cn';
import { BellIcon, CalendarHeartIcon, FolderIcon, HomeIcon, MeetingIcon } from '../icons';
import { Avatar } from '../ui/Avatar';

type NavIcon = ComponentType<{ filled?: boolean; size?: number }>;

// เมนูหลักใน sidebar
const NAV: { to: string; label: string; icon: NavIcon; end?: boolean }[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/projects', label: 'Projects', icon: FolderIcon },
  { to: '/plan', label: 'Plan', icon: CalendarHeartIcon },
  { to: '/meetings', label: 'Meeting', icon: MeetingIcon },
  { to: '/notifications', label: 'Notifications', icon: BellIcon },
];

/** แถบเมนูด้านซ้ายแบบไล่สีตาม Figma */
export default function Sidebar({ className }: { className?: string }) {
  const user = useUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { data: unread = 0 } = useUnreadCount();
  const [profileOpen, setProfileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/sign-in', { replace: true });
  }

  return (
    <aside
      className={cn(
        'flex h-full w-[272px] flex-col bg-gradient-to-b from-sidebar-top to-sidebar-bottom px-5 pt-12 pb-8 text-white xl:w-[300px] xl:px-8',
        className,
      )}
    >
      <NavLink to="/" className="block w-fit px-3" aria-label="DueIT home">
        <img src={logo} alt="DueIT" className="h-[46px] w-auto brightness-0 invert" />
      </NavLink>
      <hr className="mx-3 mt-8 mb-5 border-white/70" />

      <nav aria-label="Main" className="flex flex-col gap-2.5">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex h-[50px] items-center gap-3.5 rounded-full px-4 text-lg tracking-wide uppercase transition-colors',
                isActive ? 'bg-[#f6f8fb] text-primary' : 'text-white hover:bg-white/10',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative shrink-0">
                  <Icon size={30} filled={isActive} />
                  {to === '/notifications' && unread > 0 && (
                    <span
                      className={cn(
                        'absolute -top-1.5 -right-2 min-w-[18px] rounded-full px-1 text-center text-[10px] leading-[18px] font-bold ring-2',
                        isActive ? 'bg-primary text-white ring-[#f6f8fb]' : 'bg-white text-primary ring-sidebar-top',
                      )}
                    >
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {to === '/notifications' && unread > 0 && <span className="sr-only">({unread} unread)</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto pt-10">
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-white/10"
          title="Edit profile"
        >
          <Avatar user={user} size="lg" className="ring-2 ring-white/80" />
          <span className="min-w-0">
            <span className="block truncate text-xl font-semibold">{user.displayName}</span>
            <span className="block truncate text-base text-white/75">{user.jobTitle || 'Add your job title'}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 ml-[80px] text-sm text-white/80 underline underline-offset-2 hover:text-white"
        >
          Log Out
        </button>
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </aside>
  );
}
