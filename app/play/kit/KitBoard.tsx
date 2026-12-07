'use client';

import { Check, CheckCircle2, Clock, Gift, Layers, Lock, Trophy, X, Zap } from 'lucide-react';
import { Backdrop, Emblem, LogoMark, Wordmark } from '../ui/Brand';

const EMBLEMS = [
  { icon: Zap, tone: 0, label: 'Answer fast' },
  { icon: Layers, tone: 3, label: 'Rounds' },
  { icon: Gift, tone: 1, label: 'Prizes' },
  { icon: Lock, tone: 0, label: 'Locked in' },
  { icon: Clock, tone: 'red', label: "Time's up" },
  { icon: Check, tone: 2, label: 'Correct', solid: true },
  { icon: X, tone: 'red', label: 'Wrong', solid: true },
  { icon: Trophy, tone: 1, label: 'Winner', solid: true },
  { icon: CheckCircle2, tone: 2, label: "You're in", solid: true },
] as const;

/** The style board: every building block of the game on one page. */
export default function KitBoard() {
  return (
    <main className="qz-console-bg">
      <section className="qz-sky" style={{ minHeight: 380, display: 'grid', placeItems: 'center' }}>
        <Backdrop />
        <div style={{ display: 'grid', justifyItems: 'center', gap: 22 }}>
          <LogoMark className="qz-kit-mark" />
          <Wordmark size="xl" />
        </div>
      </section>
      <div className="qz-kit">
        <section className="qz-panel">
          <h2>Emblems</h2>
          <p className="qz-hint" style={{ marginBottom: 14 }}>Emmytech OS icon squares, used where a picture helps the words.</p>
          <div className="qz-kit-poses">
            {EMBLEMS.map((e) => (
              <figure key={e.label}>
                <Emblem icon={e.icon} tone={e.tone} variant={'solid' in e ? 'solid' : 'soft'} size={64} />
                <figcaption>{e.label}</figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section className="qz-panel">
          <h2>Wordmark</h2>
          <div className="qz-row" style={{ gap: 30, marginTop: 12 }}>
            <Wordmark size="lg" tone="dark" />
            <Wordmark size="md" tone="dark" />
            <Wordmark size="sm" tone="dark" />
          </div>
        </section>
        <section className="qz-panel">
          <h2>Answer colours (Emmytech OS icon chips)</h2>
          <div className="qz-row" style={{ marginTop: 12 }}>
            {['A', 'B', 'C', 'D'].map((l, i) => (
              <span key={l} className={`qz-chip qz-chip--lg qz-tone-${i}`}>
                {l}
              </span>
            ))}
            <button className="qz-btn">Primary</button>
            <button className="qz-btn qz-btn--gold">Join the game</button>
            <button className="qz-btn qz-btn--ghost">Ghost</button>
            <button className="qz-btn qz-btn--whatsapp">Claim on WhatsApp</button>
          </div>
        </section>
      </div>
    </main>
  );
}
