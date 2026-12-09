import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'smartx Studio · Broadcast Compliance & Ad-Pod Console',
  description:
    'European Broadcaster AdTech console for HbbTV/CTV compliance gating, VAST 4.2 inspection, OpenRTB 2.6 ad-pod optimization, and AdTech Policy Graph analysis.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F4F6F9] text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
