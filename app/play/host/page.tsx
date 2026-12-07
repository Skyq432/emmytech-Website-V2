import type { Metadata } from 'next';
import HostApp from './HostApp';

export const metadata: Metadata = {
  title: 'EmmyTechooooo! host | Emmy Technology',
  robots: { index: false, follow: false },
};

export default function GameHostPage() {
  return <HostApp />;
}
