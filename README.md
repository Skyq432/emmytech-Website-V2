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
- `/play/tv?pin=123456` — the TV view: display only, no sign-in, no buttons. It follows the game by itself and never
  shows the questions: the lobby, "Are you ready for Round N?", the round clock with the live leaderboard (names slide
  up and down as people answer, with ▲/▼ and NEW tags), then the winners on the podium with places 4 to 10 underneath.
- `/play/kit` — style board (logo mark, wordmark, emblems, colours, buttons) for checking the design.
- `/quiz` redirects to `/play`. Games are hosted from **Emmytech OS** (Marketing > EmmyTechooooo! Game): games, the
  Game room, the presenter screen and the Claims desk.

How a game runs (round play): players join in the lobby and swipe through **How to play** → the host starts the game
→ every phone, the presenter screen and the TVs play the **EmmyTechooooo!** shout together, then Round 1's card and a
countdown → the round's clock starts (45 s by default, set per round in the editor) → each player answers the round's
questions **at their own speed**: after each answer the right option turns green and the others red for a moment, then
the next question comes → the leaderboard moves live on the big screen → when everyone has finished or the clock runs
out, a 10 s break ("Are you ready for Round 2?") with each phone's round summary (right answers, points, rank) → the
next round starts by itself → after the last round, the podium, and each phone gets a "What a game!" memory card with
the prize and claim code. Right answers score 1,000 points if instant, sliding to 500 at 20 s (timed from when the
question appeared on that phone); wrong answers score 0. Scoring happens in the database, so it cannot be faked from a
phone. The host can pause a break (for a speech), start the next round early or end a round early.

Player names and phone numbers (with WhatsApp opt-in) are saved in `quiz_players`.

- **Rounds**: questions belong to named rounds, played in order with one leaderboard. A round with no questions is skipped.
- **Claim codes**: every player gets a code (EMT-4821). At the end the top 3 see their prize; everyone else sees
  "You won a mystery prize!". Messaging us on WhatsApp is compulsory: the final card says the prize is **not secured** until they tap **Secure my prize on WhatsApp**, which opens the Emmytech chat with the message and code typed.
- **Name filter**: rude names are refused at join; the host can hide a name in the lobby ("Player 4821").

Setup:

1. The database is already in place: it lives in the Emmytech OS repo (see `supabase/GAME-DATABASE.md`).
2. Nothing secret is needed on the website: players and the TV use the public key only.
3. For 500+ players, check the Supabase plan's Realtime limits (concurrent connections and messages per second).
   Phones fall back to polling if Realtime is unavailable, so the game keeps running either way.
