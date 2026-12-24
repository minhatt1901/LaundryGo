import type { Metadata } from 'next';
import './globals.css';
import { AppHeader } from '@/components/AppHeader';

export const metadata: Metadata = {
  title: 'LaundryGo — Tìm tiệm giặt còn slot & đặt ship nhanh',
  description:
    'Kết nối tiệm giặt ủi khu vực với người thuê trọ, ưu tiên tiệm còn trống slot giờ cao điểm và đặt ship 2 chiều.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-[#F8FAFC] text-slate-900 antialiased">
        <AppHeader />
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
