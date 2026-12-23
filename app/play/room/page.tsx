// SHARED with Emmytech OS src/app/room (Read the Room). Change it in the OS first, then copy it here.
import type { Metadata, Viewport } from 'next';
import './rtr.css';
import EnterCode from './EnterCode';

export const metadata: Metadata = { title: 'Read the Room | Emmy Technology', robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, themeColor: '#032489' };

export default function RoomHome() {
  return <EnterCode />;
}
