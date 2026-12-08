// Rehearsal: simulate many phones playing a Live Quiz game.
//
//   node scripts/quiz-load-test.mjs --pin 123456 --players 500
//
// Open the game on /play/host first, run this, then press Start on the host screen.
// Bots join as "Bot 001"…, subscribe to Realtime like real phones, and answer each question
// at a random moment. Afterwards press Reset on the host screen and, to remove the bots,
// reset with players removed (or delete the rehearsal game).
// Reads NEXT_PUBLIC_SUPABASE_URL and the publishable key from the environment or .env.local.
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const pin = args.pin;
const players = Number(args.players ?? 100);
const useRealtime = args.realtime !== 'false';
if (!/^\d{6}$/.test(pin ?? '')) {
  console.error('Usage: node scripts/quiz-load-test.mjs --pin 123456 [--players 500] [--realtime false]');
  process.exit(1);
}

const env = { ...process.env };
if (fs.existsSync('.env.local')) {
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].trim();
  }
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL / publishable key.');
  process.exit(1);
}

const stats = { joined: 0, joinErrors: 0, answered: 0, rejected: 0, answerErrors: 0, realtime: 0, latencies: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function bot(i) {
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const name = `Bot ${String(i + 1).padStart(3, '0')}`;
  const { data: joined, error } = await supabase.rpc('quiz_join', {
    p_pin: pin,
    p_name: name,
    p_phone: `0900${String(1000000 + i)}`,
    p_marketing_consent: false,
  });
  if (error) {
    stats.joinErrors++;
    console.error(name, error.message);
    return;
  }
  stats.joined++;
  let state = joined.state;
  let offset = 0;
  const answered = new Set();

  if (useRealtime) {
    supabase
      .channel(`quiz-${pin}`, { config: { private: false } })
      .on('broadcast', { event: 'state' }, (m) => {
        if (m.payload.v >= state.v) state = m.payload;
      })
      .subscribe((s) => s === 'SUBSCRIBED' && stats.realtime++);
  }

  while (state.phase !== 'finished') {
    if (state.phase === 'question' && !answered.has(state.index)) {
      const opensIn = Date.parse(state.started_at) - (Date.now() + offset);
      const limit = state.question.time_limit * 1000;
      const index = state.index;
      answered.add(index);
      void (async () => {
        await sleep(Math.max(0, opensIn) + 300 + Math.random() * limit * 0.6);
        const t = Date.now();
        const { data, error: err } = await supabase.rpc('quiz_submit_answer', {
          p_player_token: joined.player_token,
          p_question_index: index,
          p_choice: Math.floor(Math.random() * state.question.options.length),
        });
        stats.latencies.push(Date.now() - t);
        if (err) stats.answerErrors++;
        else if (data.accepted) stats.answered++;
        else stats.rejected++;
      })();
    }
    await sleep((useRealtime ? 6000 : 2500) * (0.8 + Math.random() * 0.4));
    const t = Date.now();
    const { data } = await supabase.rpc('quiz_get_state', { p_pin: pin });
    if (data) {
      offset = Date.parse(data.server_now) - (t + Date.now()) / 2;
      if (data.v >= state.v) state = data;
    }
  }
  await supabase.removeAllChannels();
}

console.log(`Joining ${players} bots to game ${pin} (realtime ${useRealtime ? 'on' : 'off'})…`);
const report = setInterval(() => {
  const l = [...stats.latencies].sort((a, b) => a - b);
  const p = (q) => (l.length ? l[Math.min(l.length - 1, Math.floor(l.length * q))] : '-');
  console.log(
    `joined ${stats.joined}/${players} (errors ${stats.joinErrors}) · realtime ${stats.realtime} · answers ok ${stats.answered}, late ${stats.rejected}, errors ${stats.answerErrors} · answer latency p50 ${p(0.5)} ms, p95 ${p(0.95)} ms`,
  );
}, 5000);

// Stagger joins over ~10 s like a real crowd scanning a QR code.
await Promise.all(Array.from({ length: players }, (_, i) => sleep(Math.random() * 10_000).then(() => bot(i))));
clearInterval(report);
console.log('Game finished.', stats.answered, 'answers accepted.');
process.exit(0);
