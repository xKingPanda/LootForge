import type { Metadata } from 'next';
import './globals.css';
import './forge.css';
import '../components/forge/season-start.css';
import '../components/forge/slot-goals.css';
import './season.css';
import '../components/forge/pickup-key.css';
import './armory.css';
import '../components/forge/return-strip.css';
import '../components/forge/farm-panel.css';
import './generator.css';

export const metadata: Metadata = {
  title: 'Loot Forge | Diablo IV',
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
import './workspace.css';
