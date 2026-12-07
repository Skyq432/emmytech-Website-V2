import { redirect } from 'next/navigation';

/** Old link from before the rename: the game now lives at /play. */
export default async function OldQuizPage({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  const { pin } = await searchParams;
  redirect(pin && /^\d{6}$/.test(pin) ? `/play?pin=${pin}` : '/play');
}
