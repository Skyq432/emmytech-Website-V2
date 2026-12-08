import type { Metadata } from 'next';
import KitBoard from './KitBoard';

export const metadata: Metadata = { title: 'EmmyTechooooo! kit', robots: { index: false, follow: false } };

export default function KitPage() {
  return <KitBoard />;
}
