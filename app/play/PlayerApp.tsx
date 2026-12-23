'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Clock, Flag, Flame, Gift, Layers, Loader2, Lock, MessageCircle, ShoppingBag, Smartphone, Target, Trophy, X, Zap } from 'lucide-react';
import { brand } from '@/lib/site-data';
import { ServerClock, msUntil, useServerNow } from '@/lib/quiz/clock';
import { quizApi, useQuizState } from '@/lib/quiz/player-api';
import { isEmail, isRealNgPhone } from '@/lib/quiz/phone';
import {
  FEEDBACK_MS,
  FIRST_BREAK_SECONDS,
  OPTION_LETTERS,
  SHOUT_ENDS_AT_MS,
  claimWhatsAppUrl,
  placeName,
  type AnswerResult,
  type PlayerResult,
  type QuizState,
  type RoundQuestion,
} from '@/lib/quiz/types';
import { Backdrop, Emblem, Wordmark } from './ui/Brand';
import { HowToPlay, ShoutIntro } from './ui/Intro';
import { PLAY as PLAY_ROOM_API } from './room/config';

interface Session {
  pin: string;
  token: string;
  name: string;
  phone: string;
  email?: string;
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
    writeJson(PROFILE_KEY, { name: s.name, phone: s.phone, email: s.email ?? '' });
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

/** True when the PIN belongs to a Read the Room game (it runs in Emmytech OS). */
async function isReadTheRoomPin(pin: string): Promise<boolean> {
  try {
    const res = await fetch(PLAY_ROOM_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'state', params: { pin } }), cache: 'no-store' });
    const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    return Boolean(json?.ok);
  } catch {
    return false;
  }
}

/* ------------------------------- join ------------------------------- */

function JoinScreen({ clock, defaultPin, onJoined }: { clock: ServerClock; defaultPin: string; onJoined: (s: Session, state: QuizState) => void }) {
  const [pin, setPin] = useState(defaultPin);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<QuizState | null>(null);
  const [pinChecked, setPinChecked] = useState(false);

  useEffect(() => {
    const profile = readJson<{ name: string; phone: string; email?: string }>(PROFILE_KEY);
    if (profile) {
      setName(profile.name ?? '');
      setPhone(profile.phone ?? '');
      setEmail(profile.email ?? '');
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
      .then(async (s) => {
        if (cancelled) return;
        // Not an EmmyTechooooo! game: it may be a Read the Room code (staff retreat game).
        if (!s && (await isReadTheRoomPin(pin)) && !cancelled) {
          window.location.assign(`/play/room/${pin}`);
          return;
        }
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
    if (!isRealNgPhone(phone))
      return setError('That phone number is not valid. Enter your real number, e.g. 0803 123 4567. Winners are contacted on it.');
    const mail = email.trim().toLowerCase();
    if (mail && !isEmail(mail)) return setError('That email does not look right. Check it or leave it empty.');
    setBusy(true);
    try {
      const res = await quizApi.join({ pin, name: name.trim(), phone: phone.trim(), email: mail || null, consent }, clock);
      onJoined({ pin, token: res.player_token, name: res.name, phone: phone.trim(), email: mail, consent }, res.state);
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
          <small>Use your real WhatsApp number. Winners are contacted on it.</small>
        </div>
        <div className="qz-field">
          <label htmlFor="qz-email">
            Email <span className="qz-optional">(optional)</span>
          </label>
          <input
            id="qz-email"
            className="qz-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={120}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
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

/** This phone's answers in the round in play. */
interface RoundProgress {
  key: string;
  answers: AnswerResult[];
  /** Answers are refused (the round's clock ran out on the server). */
  closed: boolean;
}

function GameScreen({ clock, session, initialState, onLeave }: { clock: ServerClock; session: Session; initialState: QuizState | null; onLeave: () => void }) {
  const { state, missing } = useQuizState(session.pin, clock, initialState);
  const now = useServerNow(clock, 100);
  const [progress, setProgress] = useState<RoundProgress | null>(null);
  const [flash, setFlash] = useState<AnswerResult | null>(null);
  const [sending, setSending] = useState<number | null>(null);
  const [sendError, setSendError] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [result, setResult] = useState<{ key: string; data: PlayerResult } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const flashTimer = useRef<number | undefined>(undefined);

  const phase = state?.phase;
  const round = state?.round ?? null;
  // A new key for every round played (started_at changes after a reset too).
  const roundKey = phase === 'round' && round ? `${round.index}:${state?.started_at}` : null;

  // Pick up this round where the phone left it (first look, reload, lost signal).
  useEffect(() => {
    if (!roundKey) return;
    setFlash(null);
    setSendError(false);
    setProgress((p) => (p?.key === roundKey ? p : null));
    let cancelled = false;
    quizApi
      .result(session.token)
      .then((r) => {
        if (cancelled) return;
        setScore(r.score);
        setProgress((p) => (p?.key === roundKey && p.answers.length >= (r.round?.answers.length ?? 0) ? p : { key: roundKey, answers: r.round?.answers ?? [], closed: false }));
      })
      .catch(() => !cancelled && setProgress((p) => p ?? { key: roundKey, answers: [], closed: false }));
    return () => {
      cancelled = true;
    };
  }, [roundKey, session.token]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  // Between rounds and at the end: this player's round summary, rank and (at the end) prize.
  const resultKey = state && (phase === 'break' || phase === 'finished') ? `${phase}:${state.round?.index ?? -1}:${state.prev_round?.index ?? -1}` : null;
  useEffect(() => {
    if (!resultKey) return;
    let cancelled = false;
    let attempt = 0;
    const load = () => {
      quizApi
        .result(session.token)
        .then((data) => {
          if (cancelled) return;
          setScore(data.score);
          setResult({ key: resultKey, data });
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
  }, [resultKey, session.token]);

  const choose = async (question: RoundQuestion, choice: number) => {
    if (!roundKey || !progress || progress.key !== roundKey || sending !== null || flash) return;
    setSending(choice);
    setSendError(false);
    if (navigator.vibrate) navigator.vibrate(30);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await quizApi.submit(session.token, question.index, choice);
        setSending(null);
        if ((res.accepted || res.reason === 'already_answered') && res.correct_index !== undefined) {
          const answer: AnswerResult = {
            index: question.index,
            choice: res.choice ?? choice,
            correct: !!res.correct,
            correct_index: res.correct_index,
            points: res.points ?? 0,
          };
          if (res.score !== undefined) setScore(res.score);
          if (navigator.vibrate) navigator.vibrate(answer.correct ? [40] : [90, 60, 90]);
          setFlash(answer);
          setProgress((p) => (p && p.key === roundKey ? { ...p, answers: [...p.answers.filter((a) => a.index !== answer.index), answer] } : p));
          window.clearTimeout(flashTimer.current);
          flashTimer.current = window.setTimeout(() => setFlash(null), FEEDBACK_MS);
        } else if (res.reason === 'out_of_order') {
          // The server has a different count (another tab?): take its list.
          const r = await quizApi.result(session.token);
          setProgress({ key: roundKey, answers: r.round?.answers ?? [], closed: false });
        } else {
          setProgress((p) => (p && p.key === roundKey ? { ...p, closed: true } : p));
        }
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    setSending(null);
    setSendError(true);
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

  const myResult = result && resultKey && result.key === resultKey ? result.data : null;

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

  if (state.phase === 'break' && round) {
    const toStart = msUntil(state.ends_at, now);
    // Round 1 opens with the shout, synced to the server clock.
    if (round.no === 1 && !state.paused && toStart > SHOUT_ENDS_AT_MS) {
      return <ShoutIntro elapsedMs={FIRST_BREAK_SECONDS * 1000 - toStart} />;
    }
    return (
      <main className="qz-phone">
        <section className="qz-scene qz-scene--full qz-sky">
          {bar(false)}
          <BreakView state={state} toStart={toStart} result={myResult} />
          <Backdrop />
        </section>
      </main>
    );
  }

  if (state.phase === 'round' && round?.questions) {
    return (
      <main className="qz-phone">
        <div className="qz-play">
          {bar(true)}
          <RoundView
            state={state}
            now={now}
            progress={progress && progress.key === roundKey ? progress : null}
            flash={flash}
            sending={sending}
            sendError={sendError}
            score={score}
            onChoose={choose}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="qz-phone">
      <div className="qz-play">
        {bar(true)}
        {state.phase === 'finished' ? (
          <FinishedView state={state} result={myResult} name={session.name} />
        ) : (
          <div className="qz-stage">
            <Loader2 size={34} className="qz-spin" />
          </div>
        )}
      </div>
    </main>
  );
}

/* ------------------------------- screens ------------------------------- */

const roundTone = (roundNo: number) => (roundNo - 1) % 4;

/** Between rounds: how the last round went, then "Are you ready for Round N?" with a countdown. */
function BreakView({ state, toStart, result }: { state: QuizState; toStart: number; result: PlayerResult | null }) {
  const round = state.round!;
  const secs = Math.max(0, Math.ceil(toStart / 1000));
  const named = state.rounds?.length > 0 && round.name;
  const summary = state.prev_round && result?.round && result.round.index === state.prev_round.index ? result.round : null;
  return (
    <div className="qz-scene-hero" style={{ gap: 18 }}>
      {state.prev_round && (
        <div className="qz-roundsum">
          <span className="qz-roundsum-kicker">Round {state.prev_round.no} done</span>
          {summary && result ? (
            <>
              <b>
                {summary.correct} of {summary.size} right · +{summary.points.toLocaleString()}
              </b>
              <span>
                You&apos;re <strong>#{result.rank ?? '–'}</strong> of {result.player_count.toLocaleString()} · {result.score.toLocaleString()} points
              </span>
            </>
          ) : (
            <Loader2 size={22} className="qz-spin" />
          )}
        </div>
      )}
      <div className={`qz-roundcard qz-tone-${roundTone(round.no)}`}>
        <div className="qz-roundcard-kicker">
          <span className="qz-chip">
            Round {round.no} of {round.count}
          </span>
          <Emblem icon={Layers} tone={roundTone(round.no) as 0 | 1 | 2 | 3} size={44} />
        </div>
        <h2>{round.no === 1 ? (named ? round.name : 'Get ready!') : `Are you ready for Round ${round.no}?`}</h2>
        <p>
          {round.no > 1 && named ? `${round.name} · ` : ''}
          {round.size} {round.size === 1 ? 'question' : 'questions'} · {round.seconds} seconds · answer at your own speed
        </p>
      </div>
      {state.paused ? (
        <div className="qz-pill qz-pill--glass" style={{ height: 'auto', padding: '10px 16px' }}>
          <Clock size={16} /> The host will start the round shortly
        </div>
      ) : (
        <div className="qz-countdown" aria-live="polite">
          <span key={secs}>{secs}</span>
        </div>
      )}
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

/** The round in play: this player's next question, the green/red flash after each answer, then "done". */
function RoundView({
  state,
  now,
  progress,
  flash,
  sending,
  sendError,
  score,
  onChoose,
}: {
  state: QuizState;
  now: number;
  progress: RoundProgress | null;
  flash: AnswerResult | null;
  sending: number | null;
  sendError: boolean;
  score: number | null;
  onChoose: (q: RoundQuestion, choice: number) => void;
}) {
  const round = state.round!;
  const questions = round.questions ?? [];
  const toEnd = msUntil(state.ends_at, now);
  const named = state.rounds?.length > 0 && round.name;

  const head = (pos: number | null) => (
    <div className="qz-qbar">
      <div className="qz-qbar-left">
        <span className={`qz-chip qz-tone-${roundTone(round.no)}`} style={{ justifySelf: 'start' }}>
          Round {round.no}
          {named ? ` · ${round.name}` : ''}
        </span>
        <span className="qz-qcount">
          {pos !== null ? `Question ${pos} of ${questions.length}` : `${questions.length} of ${questions.length} answered`}
          {score !== null && (
            <span className="qz-score-pill">
              <Zap size={13} /> {score.toLocaleString()}
            </span>
          )}
        </span>
      </div>
      <TimerRing msLeft={toEnd} total={round.seconds * 1000} />
    </div>
  );

  if (!progress) {
    return (
      <>
        {head(null)}
        <div className="qz-stage">
          <Loader2 size={36} className="qz-spin" />
        </div>
      </>
    );
  }

  const done = progress.answers.length;
  // While the flash is up, keep showing the question just answered.
  const shownIndex = flash ? questions.findIndex((q) => q.index === flash.index) : done;
  const question = shownIndex >= 0 ? questions[shownIndex] : undefined;

  if (!question || (!flash && (toEnd <= 0 || progress.closed))) {
    const right = progress.answers.filter((a) => a.correct).length;
    const points = progress.answers.reduce((sum, a) => sum + a.points, 0);
    const finished = done >= questions.length;
    return (
      <>
        {head(null)}
        <div className="qz-stage">
          <Emblem icon={finished ? CheckCircle2 : Clock} tone={finished ? 2 : 'red'} variant="solid" size={72} className="qz-emblem--pop" />
          <h2 className="qz-stage-title">{finished ? 'Round done!' : "Time's up!"}</h2>
          <span className="qz-result-chip qz-tone-2">
            {right} of {questions.length} right · +{points.toLocaleString()}
          </span>
          <p className="qz-muted">
            {toEnd > 0 ? 'Waiting for the others. Watch the leaderboard on the big screen.' : 'Adding up the round…'}
          </p>
          <span className="qz-dots" aria-hidden>
            <span />
            <span />
            <span />
          </span>
        </div>
      </>
    );
  }

  const stack = question.options.some((o) => o.length > 34) || question.options.length < 3;
  return (
    <>
      {head(shownIndex + 1)}
      <p className="qz-prompt" key={`p${question.index}`}>
        {question.prompt}
      </p>
      {flash && (
        <span className={`qz-result-chip qz-flash-chip ${flash.correct ? 'qz-tone-2' : 'qz-tone-red'}`}>
          {flash.correct ? (
            <>
              <Check size={18} strokeWidth={3} /> Correct · +{flash.points.toLocaleString()}
            </>
          ) : (
            <>
              <X size={18} strokeWidth={3} /> Not quite
            </>
          )}
        </span>
      )}
      <div className={`qz-answers${stack ? ' qz-answers--stack' : ''}`} key={`a${question.index}`}>
        {question.options.map((option, i) => {
          const isRight = flash ? i === flash.correct_index : false;
          const picked = flash ? i === flash.choice : sending === i;
          const cls = flash ? (isRight ? ' qz-answer--right' : ' qz-answer--wrong') : '';
          return (
            <button
              key={i}
              className={`qz-answer qz-tone-${i}${cls}${picked ? ' qz-answer--picked' : ''}`}
              onClick={() => onChoose(question, i)}
              disabled={!!flash || sending !== null}
            >
              <span className="qz-iconchip">
                {flash ? isRight ? <Check size={20} strokeWidth={3} /> : <X size={20} strokeWidth={3} /> : sending === i ? <Loader2 size={18} className="qz-spin" /> : OPTION_LETTERS[i]}
              </span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      {sendError && <p className="qz-error">Answer not sent. Check your connection and tap again.</p>}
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
