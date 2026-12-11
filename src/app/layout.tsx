import ProvidersWrapper from '@/components/ProvidersWrapper';
import type { Metadata } from 'next';
import NextTopLoader from 'nextjs-toploader';
import { appName } from '@/helpers/constants';
import favicon from '@/assets/images/favicon.ico';

import '@fontsource-variable/dm-sans';
import '@fontsource-variable/dm-sans/wght-italic.css';
import '../assets/css/style.css';

export const metadata: Metadata = {
  title: {
    default: appName,
    template: `%s | ${appName}`,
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
