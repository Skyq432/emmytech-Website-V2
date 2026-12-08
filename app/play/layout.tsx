import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './game.css';

// Same type as Emmytech OS.
const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'], display: 'swap' });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: 'EmmyTechooooo! | Emmy Technology',
  description: 'Play EmmyTechooooo!, the Emmy Technology live game. Enter the game PIN and answer fast.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#1e42ad',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// The game covers the whole screen so the site header and footer stay out of the way.
export default function GameLayout({ children }: { children: React.ReactNode }) {
  return <div className={`qz-root ${geistSans.variable} ${geistMono.variable}`}>{children}</div>;
}
