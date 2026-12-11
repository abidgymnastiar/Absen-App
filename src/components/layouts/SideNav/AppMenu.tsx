'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LuCalendar1, LuFileText, LuWallet } from 'react-icons/lu';

const menuItems = [
  { href: '/periode-absensi', label: 'Periode Absensi', icon: LuCalendar1 },
  { href: '/payroll', label: 'Penggajian', icon: LuWallet },
  { href: '/pengajuan-gaji', label: 'Pengajuan Gaji', icon: LuFileText },
];

export default function AppMenu() {
  const pathname = usePathname();

  return (
    <ul className="side-nav p-3">
      <li className="menu-title">
        <span>Absensi &amp; Penggajian</span>
      </li>
      {menuItems.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);

        return (
          <li key={href} className={isActive ? 'menu-item active' : 'menu-item'}>
            <Link
              href={href}
              className="menu-link"
              aria-label={label}
              aria-current={isActive ? 'location' : undefined}
            >
              <span className="menu-icon">
                <Icon />
              </span>
              <span className="menu-text">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
