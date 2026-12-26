import type { Metadata } from 'next';
import './globals.css';
import './forge.css';

export const metadata: Metadata = {
  title: 'Sanctum | Diablo IV Loot Forge',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
