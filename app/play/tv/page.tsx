import type { Metadata } from 'next';
import TvApp from './TvApp';

export const metadata: Metadata = { title: 'EmmyTechooooo! TV', robots: { index: false, follow: false } };

export default async function TvPage({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  const { pin } = await searchParams;
  return <TvApp initialPin={pin && /^\d{6}$/.test(pin) ? pin : null} />;
}
