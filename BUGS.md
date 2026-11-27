# Bug answer key

Branch `bug-hunt` only (never on `main`). One commit and one tag per bug; `bug-final` has all of them.
Each commit adds its own entry below.

| Tag | Category | File | Bug | What the player sees | Caught by `npm test`? |
|---|---|---|---|---|---|
| `bug-01` | Obvious | `src/game/scores.js` `buildBoard` | Sort order reversed (`b.attempts - a.attempts`) | The Scoreboard puts the slowest win at #1 | Yes |
| `bug-02` | Obvious | `src/game/logic.js` `isOutOfAttempts` | `>=` changed to `>` | You get one extra spin and the counter reads "7 / 6" before the loss | Yes |
| `bug-03` | Obvious | `src/game/logic.js` `powerToRotation` | The 3 base turns are dropped in power-landing mode (`power * 3.6` only) | A low-power stop turns the wheel only a few degrees, so the spin looks dead | Yes |
| `bug-04` | Curious | `src/App.jsx` save effect | `showBoard` added to the effect dependencies | After a game ends, each Scoreboard visit saves the game again, and so does Back (2 extra rows per visit), so "Games" keeps climbing | No |
| `bug-05` | Curious | `src/game/reducer.js` SPIN/SPIN_END/EAT_END, `src/components/Wheel.jsx`, `src/App.jsx` | Hard only: (a) odd attempts (1, 3, 5): the dino eats the slice next to the one the wheel stopped on (`targetIndex + 1`); (b) even attempts (2, 4, 6): the wheel slows as if stopping, then spins on 20% further; (c) if the eaten slice is the fruit, it is swapped for meat while the dino eats (`hiddenFruit`) and restored afterwards, so that attempt is never a win | Hard looks rigged: odd spins stop on a slice but a different one is bitten; even spins fake a stop and move on; a fruit that gets eaten turns to meat. Hard can never be won. Easy and Medium are fine | Yes (2 reducer tests) |
| `bug-06` | Curious | `src/game/reducer.js` SPIN | In Medium only, on every 3rd attempt (3, 6), `targetIndex` uses that spin's rotation, not the wheel's total angle | In Medium, attempts 1, 2, 4, 5 are fine. On attempts 3 and 6 the wheel stops on one slice and the game eats another (a stop on the fruit may not win; a win may happen away from the fruit). Easy and Hard are not affected | No |
| `bug-07` | Intuitive | `src/App.jsx` `onPlayAgain` | RESET reuses `state.fruitIndex` instead of `placeFruit(slices)` | After Play Again the fruit is in the same slice every game (random only on first Start) | No |
| `bug-08` | Intuitive | `src/App.jsx` Result props | The win message gets `attempts + 1` | You win on attempt 3, the counter reads "3", and the message says "You won in 4 attempts" | No |
| `bug-09` | Intuitive | `src/game/reducer.js` RESET | Attempts are kept after a loss instead of reset to 0 | After losing, Play Again starts at the full count (e.g. "5 / 5" on Hard), so the next miss loses immediately | Yes (`RESET after a loss...`) |
