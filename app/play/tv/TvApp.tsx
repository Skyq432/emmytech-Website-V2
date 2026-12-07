'use client';

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Tv } from 'lucide-react';
import { ServerClock, msUntil, useServerNow } from '@/lib/quiz/clock';
import { useQuizState } from '@/lib/quiz/player-api';
import { Backdrop, Wordmark } from '../ui/Brand';
import { BoardStage, LeaderRail, LobbyStage, PodiumStage, QuestionStage, ReadyStage, RevealStage, StageFrame } from '../ui/Stage';

/** How long the answer breakdown stays up after a reveal before the TV switches to the leaderboard. */
const REVEAL_MS = 7000;

/**
 * Display-only screen for any TV: no buttons, nothing to sign in to. It follows the game by
 * itself (the same public state the phones use) and keeps the leaderboard on screen.
 */
export default function TvApp({ initialPin }: { initialPin: string | null }) {
  const [pin, setPin] = useState(initialPin);
  if (!pin) return <PinPrompt onPin={setPin} />;
  return <TvScreen pin={pin} />;
}

function TvScreen({ pin }: { pin: string }) {
  const [clock] = useState(() => new ServerClock());
  const { state, missing } = useQuizState(pin, clock);
  const now = useServerNow(clock, 100);
  const [qr, setQr] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const revealSeen = useRef<{ v: string; at: number } | null>(null);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (!origin) return;
    QRCode.toDataURL(`${origin}/play?pin=${pin}`, { margin: 1, width: 640, errorCorrectionLevel: 'M', color: { dark: '#032489', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [origin, pin]);

  if (missing) return <PinPrompt onPin={() => window.location.assign('/play/tv')} message={`No game with PIN ${pin}.`} />;
  if (!state) {
    return (
      <main className="qz-screen qz-sky" style={{ placeItems: 'center' }}>
        <Backdrop />
        <Wordmark size="xl" />
      </main>
    );
  }

  const badge = (
    <span className="qz-pill qz-pill--glass">
      <Tv size={14} /> TV
    </span>
  );

  // Track when this reveal started on this screen, to switch to the leaderboard after a while.
  if (state.phase === 'reveal') {
    const key = `${state.index}:${state.v}`;
    if (!revealSeen.current || revealSeen.current.v.split(':')[0] !== String(state.index)) revealSeen.current = { v: key, at: Date.now() };
  }
  const sinceReveal = revealSeen.current ? Date.now() - revealSeen.current.at : 0;

  let body: React.ReactNode;
  if (state.phase === 'lobby') {
    body = <LobbyStage state={state} joinHost={origin.replace(/^https?:\/\//, '')} qr={qr} players={[]} count={state.player_count} />;
  } else if (state.phase === 'question' && state.question) {
    body =
      msUntil(state.started_at, now) > 0 ? (
        <ReadyStage state={state} now={now} />
      ) : (
        <section className="qz-screen-main qz-screen-main--split">
          <div className="qz-screen-col">
            <QuestionStage state={state} now={now} />
          </div>
          <LeaderRail state={state} />
        </section>
      );
  } else if (state.phase === 'reveal' && state.question) {
    body =
      sinceReveal < REVEAL_MS ? (
        <section className="qz-screen-main qz-screen-main--split">
          <div className="qz-screen-col">
            <RevealStage state={state} />
          </div>
          <LeaderRail state={state} />
        </section>
      ) : (
        <BoardStage state={state} />
      );
  } else {
    // The winners stay up top with the rest of the top 10 underneath: one steady final screen.
    body = <PodiumStage state={state} />;
  }

  return (
    <StageFrame state={state} badge={badge}>
      {body}
    </StageFrame>
  );
}

function PinPrompt({ onPin, message }: { onPin: (pin: string) => void; message?: string }) {
  const [value, setValue] = useState('');
  return (
    <main className="qz-screen qz-sky" style={{ placeItems: 'center' }}>
      <Backdrop />
      <form
        className="qz-login-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (/^\d{6}$/.test(value)) {
            window.history.replaceState(null, '', `?pin=${value}`);
            onPin(value);
          }
        }}
      >
        <div className="qz-sky">
          <Backdrop />
          <img className="qz-logo" src="/images/emmy-logo-on-dark.png" alt="Emmy Technology" />
          <Wordmark size="md" />
        </div>
        <div style={{ padding: '20px 22px 22px', color: 'var(--ink)' }}>
          <div className="qz-field">
            <label htmlFor="qz-tv-pin">Game PIN for this TV</label>
            <input id="qz-tv-pin" className="qz-input qz-input--pin" inputMode="numeric" maxLength={6} value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} />
          </div>
          {message && <p className="qz-error">{message}</p>}
          <button className="qz-btn qz-btn--block qz-btn--lg">Show the game</button>
        </div>
      </form>
    </main>
  );
}
