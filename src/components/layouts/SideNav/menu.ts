import type { IconType } from 'react-icons/lib';
import { LuCalendar1, LuFileText, LuWallet } from 'react-icons/lu';

export type MenuItemType = {
  key: string;
  label: string;
  isTitle?: boolean;
  href?: string;
  children?: MenuItemType[];

  icon?: IconType;
  parentKey?: string;
  target?: string;
  isDisabled?: boolean;
};

export const menuItemsData: MenuItemType[] = [
  // {
  //   key: 'Overview',
  //   label: 'Overview',
  //   isTitle: true,
  // },
  // {
  //   key: 'Dashboards',
  //   label: 'Dashboards',
  //   icon: LuMonitorDot,
  //   children: [
  //     { key: 'Analytics', label: 'Analytics', href: '/analytics' },
  //     { key: 'Ecommerce', label: 'Ecommerce', href: '/dashboard' },
  //     { key: 'Email', label: 'Email', href: '/email' },
  //     { key: 'HR', label: 'HR', href: '/hr' },
  //   ],
  // },
  // {
  //   key: 'Landing Page',
  //   label: 'Landing Page',
  //   icon: LuPictureInPicture2,
  //   children: [
  //     { key: 'One Page', label: 'One Page', href: '/onepage-landing', target: '_blank' },
  //     { key: 'Product', label: 'Product', href: '/product-landing', target: '_blank' },
  //   ],
  // },
  {
    key: 'Absensi & Payroll',
    label: 'Absensi & Penggajian',
    isTitle: true,
  },
  {
    key: 'Periode Absensi',
    label: 'Periode Absensi',
    icon: LuCalendar1,
    href: '/periode-absensi',
  },
  {
    key: 'Penggajian',
    label: 'Penggajian',
    icon: LuWallet,
    href: '/payroll',
  },
  {
    key: 'Pengajuan Gaji',
    label: 'Pengajuan Gaji',
    icon: LuFileText,
    href: '/pengajuan-gaji',
  },
  // {
  //   key: 'Notes',
  //   label: 'Notes',
  //   icon: LuClipboardList,
  //   href: '/notes',
  // },
  // {
  //   key: 'Ecommerce',
  //   label: 'Ecommerce',
  //   icon: LuShoppingBag,
  //   children: [
  //     { key: 'Products', label: 'Products', href: '/product-list' },
  //     { key: 'Products Grid', label: 'Products Grid', href: '/product-grid' },
  //     { key: 'Product Details', label: 'Product Details', href: '/product-overview' },
  //     { key: 'Shopping Cart', label: 'Shopping Cart', href: '/cart' },
  //     { key: 'Checkout', label: 'Checkout', href: '/checkout' },
  //     { key: 'Add Products', label: 'Add Products', href: '/product-create' },
  //     { key: 'Orders', label: 'Orders', href: '/orders' },
  //     { key: 'Order Details', label: 'Order Details', href: '/order-overview' },
  //     { key: 'Sellers', label: 'Sellers', href: '/sellers' },
  //   ],
  // },
];
