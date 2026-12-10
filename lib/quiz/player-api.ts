'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { PlayerResult, QuizState, SubmitResult } from './types';
import { ServerClock } from './clock';

type Supa = ReturnType<typeof createClient>;

let client: Supa | null = null;
export function quizSupabase() {
  if (!client) client = createClient();
  return client;
}

export class QuizError extends Error {}

async function rpc<T>(fn: string, params: Record<string, unknown>, clock?: ServerClock): Promise<T> {
  const sentAt = Date.now();
  const { data, error } = await quizSupabase().rpc(fn, params);
  const receivedAt = Date.now();
  if (error) throw new QuizError(friendlyError(error.message));
  if (clock && data && typeof data === 'object') {
    const d = data as { server_now?: string; state?: { server_now?: string } };
    clock.sample(d.server_now ?? d.state?.server_now, sentAt, receivedAt);
  }
  return data as T;
}

function friendlyError(message: string) {
  if (/fetch|network|Failed to/i.test(message)) return 'Connection problem. Check your data and try again.';
  return message;
}

export const quizApi = {
  getState: (pin: string, clock?: ServerClock) => rpc<QuizState | null>('quiz_get_state', { p_pin: pin }, clock),
  /** The TV's state: leaderboard and counts worked out live. */
  getTvState: (pin: string, clock?: ServerClock) => rpc<QuizState | null>('quiz_tv_state', { p_pin: pin }, clock),
  join: async (
    params: { pin: string; name: string; phone: string; email?: string | null; consent: boolean; token?: string | null },
    clock?: ServerClock,
  ) => {
    type JoinResult = { player_token: string; name: string; resumed: boolean; state: QuizState };
    const base = {
      p_pin: params.pin,
      p_name: params.name,
      p_phone: params.phone,
      p_marketing_consent: params.consent,
      p_player_token: params.token ?? null,
    };
    if (!params.email) return rpc<JoinResult>('quiz_join', base, clock);
    try {
      return await rpc<JoinResult>('quiz_join', { ...base, p_email: params.email }, clock);
    } catch (e) {
      // A database without the email column yet: join without it rather than block the player.
      if (e instanceof Error && /could not find the function/i.test(e.message)) return rpc<JoinResult>('quiz_join', base, clock);
      throw e;
    }
  },
  submit: (token: string, index: number, choice: number) =>
    rpc<SubmitResult>('quiz_submit_answer', {
      p_player_token: token,
      p_question_index: index,
      p_choice: choice,
    }),
  result: (token: string) => rpc<PlayerResult>('quiz_player_result', { p_player_token: token }),
};

/**
 * Live game state for one PIN. Realtime broadcast delivers changes instantly; polling
 * is the safety net (slow while Realtime is connected, faster when it is not). The TV
 * (`tv`) polls about once a second for the live leaderboard; it also moves the game on
 * when everyone has finished a round.
 */
export function useQuizState(pin: string | null, clock: ServerClock, initial?: QuizState | null, opts?: { tv?: boolean }) {
  const tv = !!opts?.tv;
  const [state, setState] = useState<QuizState | null>(initial ?? null);
  const [connected, setConnected] = useState(false);
  const [missing, setMissing] = useState(false);
  const versionRef = useRef(initial?.v ?? -1);
  const connectedRef = useRef(false);

  const apply = useCallback((next: QuizState | null) => {
    if (!next) return;
    // The TV's live polls carry the same version with fresher counts: take those too.
    if (next.v < versionRef.current) return;
    versionRef.current = next.v;
    setState(next);
  }, []);

  const refresh = useCallback(async () => {
    if (!pin) return;
    try {
      const next = await (tv ? quizApi.getTvState(pin, clock) : quizApi.getState(pin, clock));
      if (next === null) {
        setMissing(true);
        return;
      }
      setMissing(false);
      apply(next);
    } catch {
      /* the next poll retries */
    }
  }, [pin, clock, apply, tv]);

  useEffect(() => {
    if (initial) apply(initial);
  }, [initial, apply]);

  useEffect(() => {
    if (!pin) return;
    const supabase = quizSupabase();
    const channel = supabase
      .channel(`quiz-${pin}`, { config: { private: false, broadcast: { self: false } } })
      .on('broadcast', { event: 'state' }, (message) => {
        apply(message.payload as QuizState);
      })
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED';
        connectedRef.current = ok;
        setConnected(ok);
        if (ok) void refresh();
      });

    let timer: number | undefined;
    let stopped = false;
    const loop = async () => {
      if (stopped) return;
      if (document.visibilityState === 'visible') await refresh();
      const base = tv ? 1000 : connectedRef.current ? 6000 : 2500;
      // Jitter spreads hundreds of phones out so they do not all hit the server together.
      timer = window.setTimeout(loop, base * (0.8 + Math.random() * 0.4));
    };
    void loop();

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [pin, refresh, apply]);

  return { state, connected, missing, refresh };
}
