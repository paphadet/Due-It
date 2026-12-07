import { useId, type SVGProps } from 'react';

// ไอคอนเส้นตามชุดไอคอนใน Figma (boxicons / bootstrap / fluent / iconoir)
// แบบ filled ใช้กับเมนูที่กำลังเลือกอยู่ใน sidebar

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

// กรอบ SVG กลางที่ไอคอนทุกตัวใช้ร่วมกัน
function Svg({ size = 24, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const HomeIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p}>
    <path
      d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.5H5.5A1.5 1.5 0 0 1 4 19z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Svg>
);

export const FolderIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p}>
    <path
      d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2h8.8A1.5 1.5 0 0 1 21 9.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Svg>
);

export const CalendarHeartIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill={filled ? 'currentColor' : 'none'} />
    <path d="M3.5 9.5h17M8 3v3.5M16 3v3.5" stroke={filled ? 'currentColor' : undefined} />
    <path
      d="M12 17.2s-3-1.8-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.8-3 3.6-3 3.6z"
      fill={filled ? '#fff' : 'currentColor'}
      stroke="none"
    />
  </Svg>
);

export const MeetingIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p}>
    <rect x="2.5" y="6" width="19" height="10" rx="3" fill={filled ? 'currentColor' : 'none'} />
    <circle cx="12" cy="11" r="2" stroke={filled ? '#fff' : 'currentColor'} />
    <circle cx="6.5" cy="11" r="0.6" fill={filled ? '#fff' : 'currentColor'} stroke="none" />
    <path d="M8 19.5h8" />
  </Svg>
);

export const BellIcon = ({ filled, dot = true, ...p }: IconProps & { filled?: boolean; dot?: boolean }) => {
  // id ของ mask ต้องไม่ซ้ำกันในหน้า และตัดอักขระพิเศษออกเพื่อให้ใช้ใน url(#...) ได้ทุกเบราว์เซอร์
  const maskId = `bell-mask-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (filled) {
    // แบบ filled ต้องใช้ path ปิดของระฆังทั้งใบ (path เปิดสองท่อนของแบบเส้น พอใส่ fill
    // เบราว์เซอร์จะปิดด้วยเส้นตรงจนรูปเพี้ยน) แล้วใช้ mask เจาะช่องรอบจุดแจ้งเตือน
    return (
      <Svg {...p}>
        {dot && (
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" stroke="none" />
            <circle cx="18" cy="6" r="4.5" fill="#000" stroke="none" />
          </mask>
        )}
        <path
          d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"
          fill="currentColor"
          mask={dot ? `url(#${maskId})` : undefined}
        />
        <path d="M10 20.5a2 2 0 0 0 4 0" />
        {dot && <circle cx="18" cy="6" r="3.2" fill="currentColor" stroke="none" />}
      </Svg>
    );
  }

  return (
    <Svg {...p}>
      <path d="M6 16.5V11a6 6 0 0 1 8.2-5.6M18 11v5.5l1.5 1.5h-15L6 16.5" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
      {dot && <circle cx="18" cy="6" r="2.6" />}
    </Svg>
  );
};

export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const EditIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z" />
    <path d="M14 8l2 2" />
  </Svg>
);

export const TrashIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />
  </Svg>
);

export const ChevronIcon = ({ dir = 'down', ...p }: IconProps & { dir?: 'down' | 'up' | 'left' | 'right' }) => {
  const d = { down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6' }[dir];
  return (
    <Svg {...p}>
      <path d={d} />
    </Svg>
  );
};

export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);

export const XIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const MoreIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="5.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </Svg>
);

export const UsersIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M15.5 5.5a3.2 3.2 0 0 1 0 6.2M17.5 14.8c1.8.6 3.1 2.2 3.5 4.7" />
  </Svg>
);

export const FlagIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 21V4.5M5 4.5h11l-2 4 2 4H5" />
  </Svg>
);

export const TaskIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M8.5 12.3l2.4 2.4 4.8-5" />
  </Svg>
);

export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);

export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 4 2.8 19.5h18.4z" />
    <path d="M12 10v4.5M12 17.2v.1" />
  </Svg>
);

export const MailIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="m4 7 8 6 8-6" />
  </Svg>
);

export const NoteIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3.5h9l3.5 3.5v13.5H6z" />
    <path d="M14.5 3.5V7.5h4M9 12h6M9 15.5h4" />
  </Svg>
);

export const LinkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </Svg>
);
