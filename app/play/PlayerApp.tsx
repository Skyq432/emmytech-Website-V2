'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Clock, Flag, Flame, Gift, Hash, Layers, Loader2, Lock, MessageCircle, ShoppingBag, Smartphone, Target, Trophy, X, Zap } from 'lucide-react';
import { brand } from '@/lib/site-data';
import { ServerClock, msUntil, useServerNow } from '@/lib/quiz/clock';
import { quizApi, useQuizState } from '@/lib/quiz/player-api';
import {
  FIRST_LEAD_SECONDS,
  OPTION_LETTERS,
  SHOUT_ENDS_AT_MS,
  claimWhatsAppUrl,
  placeName,
  type PlayerResult,
  type QuizState,
} from '@/lib/quiz/types';
import { Backdrop, Emblem, Wordmark } from './ui/Brand';
import { HowToPlay, ShoutIntro } from './ui/Intro';

interface Session {
  pin: string;
  token: string;
  name: string;
  phone: string;
  consent: boolean;
}

const sessionKey = (pin: string) => `emmyquiz:session:${pin}`;
const LAST_PIN_KEY = 'emmyquiz:last-pin';
const PROFILE_KEY = 'emmyquiz:profile';
const LOGO = '/images/emmy-logo-on-dark.png';
const LOGO_LIGHT = '/images/emmy-logo-on-light.png';

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: the game still works, it just cannot resume after a refresh */
  }
}

const firstName = (name: string) => name.trim().split(/\s+/)[0].replace(/[.,]+$/, '');

export default function PlayerApp({ initialPin }: { initialPin: string | null }) {
  const [clock] = useState(() => new ServerClock());
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [joinState, setJoinState] = useState<QuizState | null>(null);
  const [pin, setPin] = useState(initialPin ?? '');

  // Resume a saved session for this PIN (refresh, lost signal, phone locked).
  useEffect(() => {
    const startPin = initialPin ?? window.localStorage.getItem(LAST_PIN_KEY) ?? '';
    setPin(startPin);
    const saved = startPin ? readJson<Session>(sessionKey(startPin)) : null;
    if (!saved) {
      setReady(true);
      return;
    }
    quizApi
      .join({ pin: saved.pin, name: saved.name, phone: saved.phone, consent: saved.consent, token: saved.token }, clock)
      .then((res) => {
        const next = { ...saved, token: res.player_token, name: res.name };
        writeJson(sessionKey(saved.pin), next);
        setJoinState(res.state);
        setSession(next);
      })
      .catch(() => window.localStorage.removeItem(sessionKey(saved.pin)))
      .finally(() => setReady(true));
  }, [initialPin, clock]);

  const onJoined = useCallback((s: Session, state: QuizState) => {
    writeJson(sessionKey(s.pin), s);
    writeJson(PROFILE_KEY, { name: s.name, phone: s.phone });
    try {
      window.localStorage.setItem(LAST_PIN_KEY, s.pin);
    } catch {
      /* ignore */
    }
    setJoinState(state);
    setSession(s);
  }, []);

  const onLeave = useCallback(() => {
    if (session) window.localStorage.removeItem(sessionKey(session.pin));
    setSession(null);
    setJoinState(null);
  }, [session]);

  if (!ready) {
    return (
      <main className="qz-phone">
        <div className="qz-stage">
          <Loader2 size={32} className="qz-spin" aria-label="Loading" />
        </div>
      </main>
    );
  }

  if (!session) return <JoinScreen clock={clock} defaultPin={pin} onJoined={onJoined} />;

  return <GameScreen key={session.pin + session.token} clock={clock} session={session} initialState={joinState} onLeave={onLeave} />;
}

/* ------------------------------- join ------------------------------- */

function JoinScreen({ clock, defaultPin, onJoined }: { clock: ServerClock; defaultPin: string; onJoined: (s: Session, state: QuizState) => void }) {
  const [pin, setPin] = useState(defaultPin);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<QuizState | null>(null);
  const [pinChecked, setPinChecked] = useState(false);

  useEffect(() => {
    const profile = readJson<{ name: string; phone: string }>(PROFILE_KEY);
    if (profile) {
      setName(profile.name ?? '');
      setPhone(profile.phone ?? '');
    }
  }, []);

  // Show the game's title as soon as a full PIN is typed.
  useEffect(() => {
    setGame(null);
    setPinChecked(false);
    if (!/^\d{6}$/.test(pin)) return;
    let cancelled = false;
    quizApi
      .getState(pin, clock)
      .then((s) => {
        if (cancelled) return;
        setGame(s);
        setPinChecked(true);
      })
      .catch(() => !cancelled && setPinChecked(false));
    return () => {
      cancelled = true;
    };
  }, [pin, clock]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(pin)) return setError('Enter the 6-digit game PIN shown on the big screen.');
    if (name.trim().length < 2) return setError('Enter your name (at least 2 letters).');
    if (phone.replace(/\D/g, '').length < 8) return setError('Enter your phone number.');
    setBusy(true);
    try {
      const res = await quizApi.join({ pin, name: name.trim(), phone: phone.trim(), consent }, clock);
      onJoined({ pin, token: res.player_token, name: res.name, phone: phone.trim(), consent }, res.state);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="qz-phone">
      <header className="qz-scene qz-scene--tall qz-sky">
        <div className="qz-scene-top">
          <img className="qz-logo" src={LOGO} alt="Emmy Technology" />
          <span className="qz-pill qz-pill--glass">
            <Zap size={14} /> Live game
          </span>
        </div>
        <div className="qz-scene-hero">
          <Wordmark size="lg" />
          <p>Play on your phone. Answer fast. Everyone wins something.</p>
          <div className="qz-hero-chips">
            <span className="qz-pill qz-pill--glass">
              <Smartphone size={14} /> No app needed
            </span>
            <span className="qz-pill qz-pill--glass">
              <Gift size={14} /> Prizes for everyone
            </span>
          </div>
        </div>
        <Backdrop />
      </header>

      <form className="qz-sheet" onSubmit={submit} noValidate>
        <h1 className="qz-sheet-title">Join the game</h1>
        <p className="qz-sheet-sub">Enter the PIN on the big screen.</p>
        <div className="qz-field">
          <label htmlFor="qz-pin">Game PIN</label>
          <input
            id="qz-pin"
            className="qz-input qz-input--pin"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="000000"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </div>
        {game && (
          <div className="qz-game-found">
            <CheckCircle2 size={17} />
            <span>
              {game.title}
              {game.partner ? ` · with ${game.partner}` : ''}
            </span>
          </div>
        )}
        {pinChecked && !game && <p className="qz-error">No game found with that PIN. Check the big screen.</p>}

        <div className="qz-field">
          <label htmlFor="qz-name">Your name</label>
          <input id="qz-name" className="qz-input" autoComplete="name" maxLength={24} placeholder="e.g. Tunde A." value={name} onChange={(e) => setName(e.target.value)} />
          <small>This shows on the leaderboard.</small>
        </div>
        <div className="qz-field">
          <label htmlFor="qz-phone">Phone number</label>
          <input
            id="qz-phone"
            className="qz-input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            placeholder="0803 000 0000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <small>We use it to contact winners.</small>
        </div>
        <label className="qz-check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Send me Emmy Technology deals and updates on WhatsApp.</span>
        </label>
        {error && (
          <p className="qz-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="qz-btn qz-btn--gold qz-btn--lg qz-btn--block" disabled={busy}>
          {busy ? <Loader2 size={20} className="qz-spin" /> : null}
          {busy ? 'Joining…' : 'Join the game'}
        </button>
        <p className="qz-fineprint">Your details are saved by Emmy Technology for this event.</p>
      </form>
    </main>
  );
}

/* ------------------------------- game ------------------------------- */

type AnswerStatus = 'sending' | 'locked' | 'late' | 'error';

function GameScreen({ clock, session, initialState, onLeave }: { clock: ServerClock; session: Session; initialState: QuizState | null; onLeave: () => void }) {
  const { state, missing } = useQuizState(session.pin, clock, initialState);
  const now = useServerNow(clock, 100);
  const [answer, setAnswer] = useState<{ index: number; choice: number; status: AnswerStatus } | null>(null);
  const [result, setResult] = useState<{ key: string; data: PlayerResult; delta: number | null } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const checkedIndex = useRef<number | null>(null);
  const lastRank = useRef<{ index: number; rank: number } | null>(null);

  const phase = state?.phase;
  const index = state?.index ?? -1;

  // If the page was reloaded mid-question, find out whether this player already answered.
  useEffect(() => {
    if (phase !== 'question' || checkedIndex.current === index) return;
    checkedIndex.current = index;
    if (answer?.index === index) return;
    quizApi
      .result(session.token)
      .then((r) => {
        if (r.last && r.last.index === index && r.last.answered && r.last.choice !== null) {
          setAnswer({ index, choice: r.last.choice, status: 'locked' });
        }
      })
      .catch(() => undefined);
  }, [phase, index, session.token, answer?.index]);

  // After each reveal (and at the end) fetch this player's points, rank and streak.
  const resultKey = state && (phase === 'reveal' || phase === 'finished') ? `${phase}:${index}:${state.v}` : null;
  useEffect(() => {
    if (!resultKey) return;
    let cancelled = false;
    let attempt = 0;
    const load = () => {
      quizApi
        .result(session.token)
        .then((data) => {
          if (cancelled) return;
          // Places moved since the previous question (positive = up).
          const prev = lastRank.current;
          const delta = prev && data.rank !== null && prev.index < index ? prev.rank - data.rank : null;
          if (data.rank !== null && (!prev || prev.index < index)) lastRank.current = { index, rank: data.rank };
          setResult({ key: resultKey, data, delta });
        })
        .catch(() => {
          attempt += 1;
          if (!cancelled && attempt < 4) window.setTimeout(load, 1500 * attempt);
        });
    };
    // Spread 500 phones over ~1.2 s instead of hitting the database in one burst.
    const timer = window.setTimeout(load, Math.random() * 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [resultKey, session.token, index]);

  const choose = async (choice: number) => {
    if (!state || state.phase !== 'question' || answer?.index === state.index) return;
    const qIndex = state.index;
    setAnswer({ index: qIndex, choice, status: 'sending' });
    if (navigator.vibrate) navigator.vibrate(30);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await quizApi.submit(session.token, qIndex, choice);
        setAnswer({ index: qIndex, choice, status: res.accepted || res.reason === 'already_answered' ? 'locked' : 'late' });
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    setAnswer({ index: qIndex, choice, status: 'error' });
  };

  const leave = confirmLeave ? (
    <button className="qz-link" onClick={onLeave}>
      Tap to leave
    </button>
  ) : (
    <button className="qz-link" onClick={() => setConfirmLeave(true)}>
      Leave
    </button>
  );

  const bar = (light: boolean) => (
    <div className={light ? 'qz-play-top' : 'qz-scene-top'}>
      <img className="qz-logo" src={light ? LOGO_LIGHT : LOGO} alt="Emmy Technology" />
      <div className="qz-row" style={{ gap: 12, flexWrap: 'nowrap' }}>
        <span className={`qz-pill${light ? '' : ' qz-pill--glass'}`}>{session.name}</span>
        {leave}
      </div>
    </div>
  );

  if (missing || !state) {
    return (
      <main className="qz-phone">
        <section className="qz-scene qz-scene--full qz-sky">
            {bar(false)}
          <div className="qz-scene-hero">
            {missing ? (
              <>
                <Emblem icon={Flag} variant="glass" />
                <h2 className="qz-scene-title">This game is over.</h2>
                <button className="qz-btn qz-btn--gold" onClick={onLeave}>
                  Join another game
                </button>
              </>
            ) : (
              <>
                <Loader2 size={34} className="qz-spin" style={{ color: '#fff' }} />
                <p>Connecting to the game…</p>
              </>
            )}
          </div>
          <Backdrop />
        </section>
      </main>
    );
  }

  const myResult = result && resultKey && result.key === resultKey ? result : null;

  if (state.phase === 'lobby') {
    return (
      <main className="qz-phone">
        <section className="qz-scene qz-sky">
            {bar(false)}
          <div className="qz-scene-hero">
            <Emblem icon={CheckCircle2} tone={2} variant="solid" size={60} />
            <h2 className="qz-scene-title">You&apos;re in, {firstName(session.name)}!</h2>
            <p>Keep this page open. Watch the big screen.</p>
          </div>
          <Backdrop />
        </section>
        <section className="qz-sheet">
          <HowToPlay state={state} />
          <div className="qz-wait" aria-live="polite">
            <span className="qz-dots" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            Waiting for the host · {state.player_count.toLocaleString()} {state.player_count === 1 ? 'player' : 'players'}
          </div>
        </section>
      </main>
    );
  }

  if (state.phase === 'question' && state.question) {
    const toStart = msUntil(state.started_at, now);
    // The first question opens with the shout, synced to the server clock.
    if (state.index === 0 && toStart > SHOUT_ENDS_AT_MS) {
      return <ShoutIntro elapsedMs={FIRST_LEAD_SECONDS * 1000 - toStart} />;
    }
    if (toStart > 0) {
      return (
        <main className="qz-phone">
          <section className="qz-scene qz-scene--full qz-sky">
                {bar(false)}
            <ReadyView state={state} toStart={toStart} />
            <Backdrop />
          </section>
        </main>
      );
    }
  }

  return (
    <main className="qz-phone">
      <div className="qz-play">
        {bar(true)}
        {state.phase === 'question' && state.question && (
          <QuestionView state={state} now={now} answer={answer?.index === state.index ? answer : null} onChoose={choose} />
        )}
        {state.phase === 'reveal' && state.question && <RevealView state={state} result={myResult?.data ?? null} delta={myResult?.delta ?? null} />}
        {state.phase === 'finished' && <FinishedView state={state} result={myResult?.data ?? null} name={session.name} />}
      </div>
    </main>
  );
}

/* ------------------------------- screens ------------------------------- */

const roundTone = (roundNo: number) => (roundNo - 1) % 4;

function ReadyView({ state, toStart }: { state: QuizState; toStart: number }) {
  const q = state.question!;
  const secs = Math.ceil(toStart / 1000);
  const named = state.rounds?.length > 0;
  return (
    <div className="qz-scene-hero" style={{ gap: 22 }}>
      {q.new_round && named ? (
        <div className={`qz-roundcard qz-tone-${roundTone(q.round_no)}`}>
          <div className="qz-roundcard-kicker">
            <span className="qz-chip">
              Round {q.round_no} of {q.round_count}
            </span>
            <Emblem icon={Layers} tone={roundTone(q.round_no) as 0 | 1 | 2 | 3} size={44} />
          </div>
          <h2>{state.rounds[q.round]}</h2>
          <p>
            {q.round_total} {q.round_total === 1 ? 'question' : 'questions'} · your points carry over
          </p>
        </div>
      ) : (
        <div className="qz-roundcard">
          <div className="qz-roundcard-kicker">
            <span className="qz-chip">Get ready</span>
            <span className="qz-qcount">
              {named ? `Q${q.round_pos} of ${q.round_total}` : `Q${state.index + 1} of ${state.total}`}
            </span>
          </div>
          <h2 style={{ fontSize: 22 }}>{q.prompt}</h2>
        </div>
      )}
      <div className="qz-countdown" aria-live="polite">
        <span key={secs}>{secs}</span>
      </div>
    </div>
  );
}

function TimerRing({ msLeft, total }: { msLeft: number; total: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, msLeft / total));
  const low = frac < 0.25;
  return (
    <div className={`qz-timer${low ? ' qz-timer--low' : ''}`} aria-label={`${Math.ceil(msLeft / 1000)} seconds left`}>
      <svg viewBox="0 0 54 54">
        <circle cx="27" cy="27" r={r} fill="#fff" stroke="#e2e8f0" strokeWidth="5" />
        <circle cx="27" cy="27" r={r} fill="none" stroke={low ? '#dc2626' : '#032489'} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <b>{Math.max(0, Math.ceil(msLeft / 1000))}</b>
    </div>
  );
}

function QuestionHeader({ state, right }: { state: QuizState; right?: React.ReactNode }) {
  const q = state.question!;
  const named = state.rounds?.length > 0;
  return (
    <div className="qz-qbar">
      <div className="qz-qbar-left">
        {named && (
          <span className={`qz-chip qz-tone-${roundTone(q.round_no)}`} style={{ justifySelf: 'start' }}>
            Round {q.round_no} · {state.rounds[q.round]}
          </span>
        )}
        <span className="qz-qcount">{named ? `Question ${q.round_pos} of ${q.round_total}` : `Question ${state.index + 1} of ${state.total}`}</span>
      </div>
      {right}
    </div>
  );
}

function QuestionView({
  state,
  now,
  answer,
  onChoose,
}: {
  state: QuizState;
  now: number;
  answer: { index: number; choice: number; status: AnswerStatus } | null;
  onChoose: (choice: number) => void;
}) {
  const q = state.question!;
  const toEnd = msUntil(state.ends_at, now);

  if (answer) {
    return (
      <>
        <QuestionHeader state={state} />
        <div className="qz-stage">
          {answer.status === 'sending' ? <Loader2 size={40} className="qz-spin" /> : answer.status === 'locked' ? <Emblem icon={Lock} tone={0} size={72} /> : <Emblem icon={Clock} tone="red" size={72} />}
          <h2 className="qz-stage-title">
            {answer.status === 'sending' && 'Sending…'}
            {answer.status === 'locked' && 'Locked in!'}
            {answer.status === 'late' && 'Too late for this one'}
            {answer.status === 'error' && 'Answer not sent'}
          </h2>
          <div className={`qz-picked qz-tone-${answer.choice}`}>
            <span className="qz-iconchip">{OPTION_LETTERS[answer.choice]}</span>
            {q.options[answer.choice]}
          </div>
          <p className="qz-muted">{answer.status === 'error' ? 'Check your connection. You can still play the next one.' : 'Waiting for everyone else…'}</p>
        </div>
      </>
    );
  }

  if (toEnd <= 0) {
    return (
      <>
        <QuestionHeader state={state} />
        <div className="qz-stage">
          <Emblem icon={Clock} tone="red" size={72} />
          <h2 className="qz-stage-title">Time&apos;s up!</h2>
          <p className="qz-muted">Be quicker on the next one.</p>
        </div>
      </>
    );
  }

  const stack = q.options.some((o) => o.length > 34) || q.options.length < 3;
  return (
    <>
      <QuestionHeader state={state} right={<TimerRing msLeft={toEnd} total={q.time_limit * 1000} />} />
      <p className="qz-prompt">{q.prompt}</p>
      <div className={`qz-answers${stack ? ' qz-answers--stack' : ''}`}>
        {q.options.map((option, i) => (
          <button key={i} className={`qz-answer qz-tone-${i}`} onClick={() => onChoose(i)}>
            <span className="qz-iconchip">{OPTION_LETTERS[i]}</span>
            <span>{option}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Stat({ icon, tone, label, value, note, noteKind }: { icon: React.ReactNode; tone: string; label: string; value: React.ReactNode; note?: React.ReactNode; noteKind?: 'up' | 'down' }) {
  return (
    <div className="qz-stat">
      <div className="qz-stat-head">
        {label}
        <span className={`qz-iconchip qz-tone-${tone}`}>{icon}</span>
      </div>
      <div className="qz-stat-value">{value}</div>
      {note && <div className={`qz-stat-note${noteKind ? ` qz-stat-note--${noteKind}` : ''}`}>{note}</div>}
    </div>
  );
}

function RevealView({ state, result, delta }: { state: QuizState; result: PlayerResult | null; delta: number | null }) {
  const q = state.question!;
  const correct = q.correct_index ?? 0;
  if (!result) {
    return (
      <div className="qz-stage">
        <Loader2 size={36} className="qz-spin" />
        <p className="qz-muted">Checking your answer…</p>
      </div>
    );
  }
  const last = result.last && result.last.index === state.index ? result.last : null;
  const answered = !!last?.answered;
  const isRight = !!last?.correct;

  return (
    <>
      <QuestionHeader state={state} />
      <div className="qz-stage" style={{ justifyContent: 'flex-start', paddingTop: 6 }}>
        <Emblem icon={isRight ? Check : X} tone={isRight ? 2 : 'red'} variant="solid" size={84} className="qz-emblem--pop" />
        <span className={`qz-result-chip ${isRight ? 'qz-tone-2' : 'qz-tone-red'}`}>
          {isRight ? (
            <>
              <Check size={18} strokeWidth={3} /> +{(last?.points ?? 0).toLocaleString()}
            </>
          ) : answered ? (
            'Not quite'
          ) : (
            'No answer'
          )}
        </span>
        <h2 className="qz-stage-title">{isRight ? 'Correct!' : answered ? 'So close.' : 'Too slow!'}</h2>
        {!isRight && (
          <div className={`qz-picked qz-tone-${correct}`}>
            <span className="qz-iconchip">{OPTION_LETTERS[correct]}</span>
            <span>
              <small className="qz-muted" style={{ display: 'block', fontSize: 12 }}>
                The answer was
              </small>
              {q.options[correct]}
            </span>
          </div>
        )}
        <div className="qz-stats qz-stats--3">
          <Stat icon={<Zap size={14} />} tone="0" label="Points" value={(result.score ?? 0).toLocaleString()} />
          <Stat
            icon={<Hash size={14} />}
            tone="3"
            label="Rank"
            value={`#${result.rank ?? '–'}`}
            note={delta ? `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'place' : 'places'}` : `of ${result.player_count.toLocaleString()}`}
            noteKind={delta ? (delta > 0 ? 'up' : 'down') : undefined}
          />
          <Stat icon={<Flame size={14} />} tone="1" label="Streak" value={result.streak} note={`best ${result.best_streak}`} />
        </div>
        <p className="qz-nudge">
          {result.rank === 1 ? (
            <>
              <b>You&apos;re leading.</b> Hold on to it.
            </>
          ) : result.behind !== null && result.rank !== null ? (
            result.behind === 0 ? (
              <>
                Level on points with <b>#{result.rank - 1}</b>. Be faster.
              </>
            ) : (
              <>
                <b>{result.behind.toLocaleString()} points</b> behind #{result.rank - 1}
              </>
            )
          ) : null}
        </p>
      </div>
    </>
  );
}

function FinishedView({ state, result, name }: { state: QuizState; result: PlayerResult | null; name: string }) {
  // Messaging us on WhatsApp is compulsory to claim; remember that this phone opened the chat.
  const tapKey = `emmyquiz:messaged:${state.pin}`;
  const [tapped, setTapped] = useState(false);
  useEffect(() => {
    try {
      setTapped(localStorage.getItem(tapKey) === '1');
    } catch {}
  }, [tapKey]);
  if (!result) {
    return (
      <div className="qz-stage">
        <Loader2 size={34} className="qz-spin" />
        <p className="qz-muted">Adding up the scores…</p>
      </div>
    );
  }
  const podium = result.rank !== null && result.rank <= 3;
  const claimUrl = result.claim_code
    ? claimWhatsAppUrl(brand.whatsapp, { name: result.name, code: result.claim_code, rank: result.rank, prize: result.prize })
    : brand.whatsapp;
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const openWhatsApp = () => {
    setTapped(true);
    try {
      localStorage.setItem(tapKey, '1');
    } catch {}
  };

  return (
    <div className="qz-memory">
      <div className="qz-memory-hero">
        <Emblem icon={podium ? Trophy : Gift} tone={1} variant="solid" size={72} className="qz-emblem--pop qz-emblem--halo" />
        <h2 className="qz-stage-title">What a game, {firstName(name)}!</h2>
      </div>

      <section className="qz-prizecard">
        <small>
          EMMYTECHOOOOO! · {date}
        </small>
        {podium ? (
          <h3>
            You came {placeName(result.rank!)}!{result.prize ? ` You won ${result.prize}.` : ''}
          </h3>
        ) : (
          <h3>You won a mystery prize!</h3>
        )}
        {result.claim_code && (
          <span className="qz-code" aria-label={`Your code ${result.claim_code}`}>
            {result.claim_code}
          </span>
        )}
        {tapped ? (
          <p className="qz-must qz-must--done">
            <CheckCircle2 size={18} />
            <span>
              <b>Did you press send in WhatsApp?</b> Your prize is secured once we get your message. We reply in the chat
              {podium ? ', then show this screen at the Emmy Technology stand.' : ' and tell you your prize.'}
            </span>
          </p>
        ) : (
          <p className="qz-must">
            <Lock size={18} />
            <span>
              <b>Not secured yet.</b> Tap below and send us the message on WhatsApp now.
              {podium ? ' No message, no prize.' : ' Mystery prizes go to the first people to message.'}
            </span>
          </p>
        )}
        <a className={`qz-btn qz-btn--lg qz-btn--block${tapped ? '' : ' qz-btn--pulse'}`} href={claimUrl} target="_blank" rel="noreferrer" onClick={openWhatsApp}>
          <MessageCircle size={20} /> {tapped ? 'Open WhatsApp again' : 'Secure my prize on WhatsApp'}
        </a>
      </section>

      <div className="qz-stats">
        <Stat icon={<Trophy size={14} />} tone="1" label="Final rank" value={`#${result.rank ?? '–'}`} note={`of ${result.player_count.toLocaleString()} players`} />
        <Stat icon={<Zap size={14} />} tone="0" label="Points" value={(result.score ?? 0).toLocaleString()} />
        <Stat icon={<Target size={14} />} tone="2" label="Correct" value={`${result.correct_count ?? 0}/${state.total}`} />
        <Stat
          icon={<Flame size={14} />}
          tone="3"
          label="Best streak"
          value={result.best_streak}
          note={result.fastest_ms !== null ? `fastest ${(result.fastest_ms / 1000).toFixed(1)}s` : undefined}
        />
      </div>
      <a className="qz-link" href="/products" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', justifySelf: 'center' }}>
        <ShoppingBag size={15} /> Shop Emmy Technology
      </a>
    </div>
  );
}
