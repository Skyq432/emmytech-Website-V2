# Emmy Technology Website

A modern multi-page Next.js website for Emmy Technology, built with dedicated pages for every main navigation item.

## Pages

- `/` — Home
- `/about` — About Emmy Technology
- `/services` — Services
- `/products` — Products and future e-commerce structure
- `/portfolio` — Project/photo gallery structure
- `/ambassador` — Campus Ambassador Program
- `/contact` — Contact and branch information

## Brand Colours

- Primary: `#032489`
- Secondary: `#ffb100`

## Start the Project

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Project Manager Check

```bash
npm run pm-check
```

This checks the project routes and key files.

## Manual Photo Work Needed

The project uses temporary online image links and labelled image spaces. Replace them with real Emmy Technology photos.

1. Download the photos from the Google Photos and Pixieset links provided by the client.
2. Add photos into `public/images/gallery/`.
3. Open `lib/site-data.ts`.
4. Replace the `recommendedImages` URLs with local paths, for example:

```ts
hero: '/images/gallery/hero.jpg'
```

## E-commerce Work Needed Later

The Products page is prepared for product listings, but live e-commerce still needs backend work:

- Product upload/admin dashboard.
- Product images and real prices.
- Stock status.
- Cart and checkout.
- Payment integration.
- Order notification via email/WhatsApp.

## Contact Form Work Needed Later

The contact form is a UI placeholder. Connect it using a preferred service such as a Next.js API route, Formspree, Resend, EmailJS, Supabase or another backend.

## EmmyTechooooo! live game (events)

A live multiplayer game for events: one presenter screen on the projector, any number of TVs, hundreds of players on
their phones. The look follows Emmytech OS (Geist, #032489 / #FFB100, white cards, tinted icon chips): deep brand-blue
surfaces with a fine dot grid and the logo triangle as a watermark, Lucide icons in tinted squares, no illustrations or
mascot. There is no audio anywhere.

- `/play` — players enter the 6-digit game PIN (or scan the QR code), their name and phone number, then play.
- `/play/host` — the host signs in, writes questions (or pastes them), opens a game's **Game room** or the presenter screen.
- `/play/tv?pin=123456` — the TV view: display only, no sign-in, no buttons. It follows the game by itself and keeps the
  leaderboard on screen (question + top players, the answer breakdown, the top 10, then one final screen: the winners on the podium with places 4 to 10 underneath).
- `/play/kit` — style board (logo mark, wordmark, emblems, colours, buttons) for checking the design.
- `/quiz` and `/quiz/host` redirect to `/play` and `/play/host`.

How a game runs: players join in the lobby and swipe through **How to play** (answer fast, the rounds, the prizes) →
the host starts the game → every phone, the presenter screen and the TVs play the **EmmyTechooooo!** shout together
(the gold Emmytech triangle pulses with rings while the o's pop one by one, phones buzz on each o; timed from the server clock) → the round's
title card and a countdown → the question opens at the same server instant for everyone → reveal when the timer runs
out or everyone has answered → each phone shows points, rank (with ▲/▼ places) and streak → leaderboard → next question
→ podium, and each phone gets a "What a game!" memory card with the prize and claim code. Correct answers score 1000
points if instant, sliding to 500 at the buzzer; wrong answers score 0. Scoring happens in the database, so it cannot be
faked from a phone.

**Game room** (host → a game's title or **Game room**): everything about one game, refreshed every 4 seconds —
players (with a joins sparkline) and WhatsApp opt-in, answer rate, correct answers, the fastest answer, how many
messaged us, prizes given, discount uses at the stand and in the shop, sales from codes; copy/open links for players,
the TV view and the presenter screen; every question with how many answered, the share who got it right and the average
time; the top 10; and highlights (hardest and easiest question, fastest finger).

Player names and phone numbers (with WhatsApp opt-in) are saved in `quiz_players`. Download them with **Leads CSV**.

- **Rounds**: questions belong to named rounds (default: the CEO's presentation, the event, Emmy Technology), played in
  order with one leaderboard. Each round opens with a title card. In pasted questions, `# Round 2: The event` starts a round.
- **Prizes and discount** (edit page): top 3 prizes, the mystery prize and how many, the stand and shop discounts and how
  many days codes last. They can be changed after the game too.
- **Claim codes**: every player gets a code (EMT-4821). At the end the top 3 see their prize; everyone else sees
  "You won a mystery prize!". Messaging us on WhatsApp is compulsory: the final card says the prize is **not secured** until they tap **Secure my prize on WhatsApp**, which opens the Emmytech chat with the message and code typed. The Claims desk holds every prize, top 3 included, until the message is marked.
- **Claims desk** (`/play/host` → Claims desk): look up a code or phone number, mark that they messaged (mystery prizes go
  in message order), record the prize and the discount use at the stand or in the shop with the sale amount.
- **Name filter**: rude names are refused at join; the host can click a name in the lobby to hide it ("Player 4821").

Setup:

1. The database is already in place: it lives in the Emmytech OS repo (see `supabase/GAME-DATABASE.md`). Games are
   hosted from Emmytech OS (Marketing > EmmyTechooooo! Game).
2. The old website host page (`/play/host`) only works if `SUPABASE_SERVICE_ROLE_KEY` and `QUIZ_HOST_PIN` are set
   in the server environment; without them it refuses.
3. For 500+ players, check the Supabase plan's Realtime limits (concurrent connections and messages per second).
   Phones fall back to polling if Realtime is unavailable, so the game keeps running either way.
