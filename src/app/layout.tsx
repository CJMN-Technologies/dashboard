import type { Metadata } from 'next';
import '../frontend/styles/index.css';

export const metadata: Metadata = {
  title: 'Group 11 - Dashboard',
  description: 'This web app provides real-time insights and predictive analytics for LRT-2 station management, enhancing operational efficiency and commuter experience.',
  robots: 'noindex, nofollow',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" style={{ height: '100%', margin: 0 }} suppressHydrationWarning>
      <body style={{ height: '100%', margin: 0 }} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
