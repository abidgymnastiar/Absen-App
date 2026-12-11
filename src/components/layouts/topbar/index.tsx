import Link from 'next/link';
import { LuCircleUserRound, LuLogOut, LuSettings } from 'react-icons/lu';
import SidenavToggle from './SidenavToggle';
import ThemeModeToggle from './ThemeModeToggle';

const Topbar = () => {
  return (
    <div className="app-header min-h-topbar-height flex items-center sticky top-0 z-30 bg-(--topbar-background) border-b border-default-200">
      <div className="w-full flex items-center justify-between px-6">
        <SidenavToggle />

        <div className="flex items-center gap-3">
          <ThemeModeToggle />

          <div className="topbar-item">
            <button
              className="btn btn-icon size-8 hover:bg-default-150 rounded-full"
              type="button"
              aria-label="Pengaturan tampilan"
              aria-haspopup="dialog"
              aria-expanded="false"
              aria-controls="theme-customization"
              data-hs-overlay="#theme-customization"
            >
              <LuSettings className="size-4.5" />
            </button>
          </div>

          <div className="topbar-item hs-dropdown relative">
            <button
              type="button"
              className="hs-dropdown-toggle btn btn-icon size-8 hover:bg-default-150 rounded-full"
              aria-label="Menu akun"
              aria-expanded="false"
            >
              <LuCircleUserRound className="size-5" />
            </button>
            <div className="hs-dropdown-menu min-w-32">
              <Link
                href="/basic-logout"
                className="flex items-center gap-3.5 py-1.5 px-3 text-default-600 hover:bg-default-150 rounded font-medium"
              >
                <LuLogOut className="size-4" />
                Keluar
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Topbar;
