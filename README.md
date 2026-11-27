# Fruit Dino

A spin-wheel game. A hungry dino sits at the top of the wheel. Set the power, spin, and the dino eats whatever lands in front of its mouth. Seven segments are meat, one is fruit. Eat the fruit to win.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (Vitest)
npm run build    # production build
```

## Difficulty

The game opens on a setup screen. Pick a mode, set the attempt limit (Medium and Hard only) and click **Play game**. Harder modes add slices (a smaller fruit target), speed up the power meter, and limit attempts.

| Mode | Slices | Meter sweep | Fruit hit chance | Attempt limit (prefilled) |
|---|---|---|---|---|
| Easy | 6 | 3 s | 1 in 6 | Unlimited |
| Medium (default) | 8 | 2 s | 1 in 8 | 6 |
| Hard | 12 | 1 s | 1 in 12 | 5 |

- The limit must be a whole number from 1 to 20 (`MIN_ATTEMPT_LIMIT` and `MAX_ATTEMPT_LIMIT` in `src/game/logic.js`). Play game is disabled until it is valid.
- Switching mode on the setup screen refills the limit with that mode's default.
- The **Settings** button in the game (disabled while the wheel is spinning or the dino is eating) returns to the setup screen with the current settings prefilled. Starting a game from there resets everything.
- Slices, meter speed and default limits live in `DIFFICULTIES` in `src/game/logic.js`.

## Rules

- A power meter sweeps 1 to 100 and back (sweep time depends on difficulty). Click **STOP!** to lock the value.
- The wheel spins and the dino eats the segment in front of it.
- Meat grows back and you try again. Attempts are counted (`2 / 6` on limited modes). Easy has no limit.
- Eating the fruit wins, even on your last attempt. Passing over the fruit mid-spin does not count.
- On Medium and Hard, using every attempt without eating the fruit loses the game.
- The wheel angle is cumulative. Each spin starts where the last one stopped.
- The fruit position is random and fixed until the game is won. **Play again** (after a win or a loss) resets everything and keeps the same mode and limit.

## How power maps to the spin

Set by `DEFAULT_SPIN_MODE` in `src/game/logic.js`.

| Mode | Rotation per spin | Effect |
|---|---|---|
| `power-landing` (default) | `3 full turns + power × 3.6°` | Every spin looks the same. Power only decides where it stops: 50 power shifts the stop by 180°, 100 power by a full 360° (back to the same spot). |
| `linear` | `power × 7.2°` | Spin length follows power: 50 power is one full turn, 100 power is two. Power `p` and `p + 50` land on the same segment. |

The spin animation always takes 3 seconds, so in `linear` mode a high power just spins faster.

## Which segment is eaten

Segment 0 starts at 12 o'clock and segments run clockwise, each `360 / slices` degrees wide (45° on Medium). For a total rotation `angle`, the segment in front of the dino is:

```
floor(((360 - (angle mod 360)) mod 360) / (360 / slices))
```

A stop exactly on a boundary belongs to the later segment.

## Scoreboard

- Enter your name (1 to 20 characters, remembered in the browser) on the setup screen.
- Every finished game (win or loss) saves one record: name, mode, attempts used, attempt limit, result, time.
- **Scoreboard** (setup screen and in-game) shows the top 10 per mode: one best win per player (fewest attempts, earliest win on a tie), plus games played.
- Only wins at the mode's default attempt limit are ranked. Games with a changed limit are saved and counted, not ranked.
- Records are currently stored in this browser (`localStorage`). `src/game/scoreStore.js` has the `list()` and `add(record)` interface to swap for a shared backend.

### Shared scoreboard (Google Sheet)

By default scores stay in one browser. To share them, deploy `scoreboard-apps-script/Code.gs` as an Apps Script web app on a Google Sheet:

1. Create a Google Sheet, then **Extensions > Apps Script**.
2. Replace the editor contents with `Code.gs`, save, and run `doGet` once to grant access (it creates the `Scores` tab).
3. **Deploy > New deployment > Web app**: execute as **Me**, access **Anyone**. Copy the `/exec` URL.
4. Copy `.env.example` to `.env.local`, set `VITE_SCOREBOARD_URL` to that URL, and restart `npm run dev`.

To keep a second set of scores in the same Sheet (for example a bug-hunt build), set `VITE_SCOREBOARD_TAB=bug` at build time. The app then adds `?tab=bug` to every request and the script reads and writes the `Scores-bug` tab instead of `Scores`. Only `Scores` and `Scores-bug` are allowed. Redeploy the script with the updated `Code.gs` first: an older deployment ignores `?tab=` and would write to `Scores`.

The endpoint is public and not authenticated: anyone with the URL can read scores or add valid-looking records. After editing the script, use **Deploy > Manage deployments > Edit > New version** so the same URL serves the change.

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` deploys one tag or branch at a time.

1. One-time: **Settings > Pages > Source: GitHub Actions**.
2. One-time: **Settings > Secrets and variables > Actions > Variables**, add `VITE_SCOREBOARD_URL` (the Apps Script `/exec` URL). It ends up in the public JavaScript.
3. **Actions > Deploy to GitHub Pages > Run workflow**, enter the ref (`v0-clean`).

Site: `https://<owner>.github.io/fruit-dino/`. Refs starting with `bug` are built with `VITE_SCOREBOARD_TAB=bug` (Scores-bug tab) and skip the tests. Running the workflow again replaces the live version.

## Game states

`setup` (settings screen) → `idle` (meter running) → `spinning` (wheel turning) → `eating` (dino chomps) → back to `idle`, `won` on the fruit, or `lost` when the last attempt is used up on meat.

## Code layout

- `src/game/logic.js`: pure functions for spin math, segment lookup and the meter.
- `src/game/reducer.js`: the game state machine.
- `src/game/scores.js`: scoreboard rules (names, records, ranking). `src/game/scoreStore.js`: storage behind `list()` / `add()`.
- `src/components/`: `Wheel`, `Dino`, `PowerMeter`, `SetupScreen`, `DifficultySelect`, `Scoreboard`, `Result`, `Confetti`, `icons`.
- `src/game/*.test.js`: unit tests for the logic and reducer.

## Findings (bug-hunt build)

Players can send what they find while hunting. The game shows a **Findings** button when it is built with
`VITE_FINDINGS=on` (the deploy workflow sets this for `bug*` refs). Each submission goes to the
`Findings-bug` tab of the same Sheet, posted as the player's game name.

A local tool sorts them into obvious / curious / intuitive and shows them live. It runs on your machine only
and is never deployed:

```
node findings-live/run.mjs            # uses VITE_SCOREBOARD_URL from .env.local, tab "bug"
open http://localhost:5180/           # add ?present for the projector view (or press P)
```

- Each new finding is classified with your own `claude -p` (no tools, no saved session), using `BUGS.md`
  as the answer key, so it also records which planted bug it matches.
- The three column headings start hidden (grey bars with a "?"). One click on any heading reveals all three; press R, or use the **Hide / Reveal headings** button, to toggle them again. A reload keeps the current state for that tab.
- **Freeze** (button, or press F) stops reading the Sheet and stops the page refreshing, so the results stay put while you present. Anything already collected still gets classified. **Resume** picks up where it left off; late submissions stay in the Sheet.
- Each finding gets a **full** match (it clearly describes one bug) or a **partial** match (vague, could be up to 3 bugs, shown as "Maybe 02 · 08 · 09"). "Show coverage" lists the nine bugs as found (full), partial or not found, with how many people each; "Re-classify all" redoes everything.
- Results are kept in `findings-live/findings.json` (git-ignored). Use the x on a card to hide it.
- To try it without Google, run `node findings-live/mock-endpoint.mjs` and pass
  `--source "http://127.0.0.1:8787/exec?kind=findings&tab=bug"`; use `--fake` to skip Claude.
- After changing `scoreboard-apps-script/Code.gs`, redeploy it (Deploy > Manage deployments > Edit > New version).
