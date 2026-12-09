import ProvidersWrapper from '@/components/ProvidersWrapper';
import type { Metadata } from 'next';
import NextTopLoader from 'nextjs-toploader';
import { DEFAULT_PAGE_TITLE } from '../helpers/constants';
import favicon from '@/assets/images/favicon.ico';

import '@fontsource-variable/dm-sans';
import '@fontsource-variable/dm-sans/wght-italic.css';
import '@fontsource-variable/tourney';
import '@fontsource-variable/tourney/wght-italic.css';
import 'flatpickr/dist/flatpickr.css';
import 'swiper/swiper-bundle.css';
import '../assets/css/style.css';

export const metadata: Metadata = {
  title: {
    default: DEFAULT_PAGE_TITLE,
    template: '%s | Tailwick - Tailwind CSS 3 Admin Layout & UI Kit Template',
  },
  icons: {
    icon: favicon.src,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased">
        <NextTopLoader showSpinner={false} color="var(--color-primary)" />
        <ProvidersWrapper>{children}</ProvidersWrapper>
      </body>
    </html>
  );
}
