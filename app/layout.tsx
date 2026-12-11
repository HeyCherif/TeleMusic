import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TeleMusic — Sound in Glass',
  description:
    'Lecteur musical local Liquid Glass avec bibliothèque hors ligne, onde sonore interactive SoundGlass et paroles synchronisées.',
  openGraph: {
    title: 'TeleMusic — Sound in Glass',
    description:
      'Lecteur musical local Liquid Glass avec bibliothèque hors ligne, onde sonore interactive SoundGlass et paroles synchronisées.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TeleMusic — Sound in Glass',
    description:
      'Lecteur musical local Liquid Glass avec bibliothèque hors ligne, onde sonore interactive SoundGlass et paroles synchronisées.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      className="dark"
    >
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[#101318] text-[#F4F5F7] selection:bg-white/20 selection:text-white overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
