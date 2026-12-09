# EmmyTechooooo! game database

The game's tables and functions (`quiz_*`) live in the Emmytech OS repo, not here:

- `Emmytechnology-operating-system/supabase/migrations/20261207090000_emmytechooooo_game.sql`
- `Emmytechnology-operating-system/supabase/migrations/20261207100000_emmytechooooo_os_integration.sql`
- `Emmytechnology-operating-system/supabase/migrations/20261208150000_emmytechooooo_round_play.sql` (round play)

Both were applied to the shared Supabase project on 2026-12-07. Do not add a copy of them to this repo:
running the same file twice would overwrite the live game functions.

This website only uses the player and TV side (`/play`, `/play/tv`) with the public key.
