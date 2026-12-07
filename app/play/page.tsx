import PlayerApp from './PlayerApp';

export default async function PlayPage({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  const { pin } = await searchParams;
  const cleanPin = pin && /^\d{6}$/.test(pin) ? pin : null;
  return <PlayerApp initialPin={cleanPin} />;
}
