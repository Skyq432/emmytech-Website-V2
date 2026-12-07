import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash, timingSafeEqual } from 'node:crypto';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// action -> [database function, allowed parameter names]
const actions: Record<string, [string, string[]]> = {
  list: ['quiz_host_list_games', []],
  get: ['quiz_host_get_game', ['p_game_id']],
  save: ['quiz_host_save_game', ['p_game_id', 'p_title', 'p_partner_name', 'p_questions', 'p_max_players', 'p_rounds', 'p_settings']],
  start: ['quiz_host_start_question', ['p_game_id', 'p_index', 'p_lead_seconds']],
  reveal: ['quiz_host_reveal', ['p_game_id']],
  finish: ['quiz_host_finish', ['p_game_id']],
  reset: ['quiz_host_reset', ['p_game_id', 'p_remove_players']],
  live: ['quiz_host_live', ['p_game_id']],
  overview: ['quiz_host_overview', ['p_game_id']],
  export: ['quiz_host_export', ['p_game_id']],
  delete: ['quiz_host_delete_game', ['p_game_id']],
  hide: ['quiz_host_hide_player', ['p_game_id', 'p_player_id']],
  'find-claims': ['quiz_host_find_claims', ['p_query']],
  'claim-action': ['quiz_host_claim_action', ['p_player_id', 'p_action', 'p_where', 'p_amount', 'p_note']],
};

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

function pinMatches(given: string | null, expected: string) {
  if (!given) return false;
  return timingSafeEqual(digest(given), digest(expected));
}

export async function POST(request: Request) {
  const hostPin = process.env.QUIZ_HOST_PIN;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

  if (!hostPin || hostPin.length < 6 || !supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { ok: false, error: 'Quiz hosting is not set up. Add QUIZ_HOST_PIN (6+ characters) and SUPABASE_SERVICE_ROLE_KEY to the server environment.' },
      { status: 503 },
    );
  }

  if (!pinMatches(request.headers.get('x-quiz-host-pin'), hostPin)) {
    // Slow down guessing.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return NextResponse.json({ ok: false, error: 'Wrong host password.' }, { status: 401 });
  }

  let body: { action?: string; params?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const entry = body.action ? actions[body.action] : undefined;
  if (!entry) {
    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  }

  const [rpcName, allowed] = entry;
  const params: Record<string, unknown> = {};
  for (const key of allowed) {
    if (body.params && key in body.params) params[key] = body.params[key];
  }

  try {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.rpc(rpcName, params);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, data }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: false, error: 'The quiz service could not be reached.' }, { status: 502 });
  }
}
