'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LuCalendar1, LuFileText, LuLayoutDashboard, LuWallet } from 'react-icons/lu';

const menuItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LuLayoutDashboard },
  { label: 'Absensi & Penggajian' },
  { href: '/periode-absensi', label: 'Periode Absensi', icon: LuCalendar1 },
  { href: '/payroll', label: 'Penggajian', icon: LuWallet },
  { href: '/pengajuan-gaji', label: 'Pengajuan Gaji', icon: LuFileText },
] as const;

export default function AppMenu() {
  const pathname = usePathname();

  return (
    <ul className="side-nav p-3">
      {menuItems.map(item => {
        if (!('href' in item)) {
          return (
            <li key={item.label} className="menu-title">
              <span>{item.label}</span>
            </li>
          );
        }

        const { href, label, icon: Icon } = item;
        const isActive = pathname === href || pathname.startsWith(`${href}/`);

        return (
          <li key={href} className={isActive ? 'menu-item active' : 'menu-item'}>
            <Link
              href={href}
              className="menu-link"
              aria-label={label}
              aria-current={pathname === href ? 'page' : isActive ? 'location' : undefined}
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
