import Image from 'next/image';
import Link from 'next/link';

import SimplebarClient from '@/components/client-wrapper/SimplebarClient';
import AppMenu from './AppMenu';
import HoverToggle from './HoverToggle';

import logo from '@/assets/images/absen-app-logo.png';

const Sidebar = () => {
  return (
    <aside id="app-menu" className="app-menu">
      <Link
        href="/periode-absensi"
        className="logo-box sticky top-0 flex min-h-topbar-height items-center justify-start px-6 backdrop-blur-xs"
      >
        <div className="logo-light">
          <Image src={logo} className="logo-lg h-auto w-40" alt="Absen App" width={240} />
          <Image src={logo} className="logo-sm h-auto w-10" alt="Absen App" width={240} />
        </div>

        <div className="logo-dark">
          <Image src={logo} className="logo-lg h-auto w-40" alt="Absen App" width={240} />
          <Image src={logo} className="logo-sm h-auto w-10" alt="Absen App" width={240} />
        </div>
      </Link>

      <HoverToggle />

      <div className="relative min-h-0 flex-grow">
        <SimplebarClient className="size-full">
          <AppMenu />
        </SimplebarClient>
      </div>
    </aside>
  );
};

export default Sidebar;
