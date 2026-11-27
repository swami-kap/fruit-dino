# Bug answer key

Branch `bug-hunt` only (never on `main`). One commit and one tag per bug; `bug-final` has all of them.
Each commit adds its own entry below.

| Tag | Category | File | Bug | What the player sees | Caught by `npm test`? |
|---|---|---|---|---|---|
| `bug-01` | Obvious | `src/game/scores.js` `buildBoard` | Sort order reversed (`b.attempts - a.attempts`) | The Scoreboard puts the slowest win at #1 | Yes |
| `bug-02` | Obvious | `src/game/logic.js` `isOutOfAttempts` | `>=` changed to `>` | You get one extra spin and the counter reads "7 / 6" before the loss | Yes |
| `bug-03` | Obvious | `src/game/logic.js` `powerToRotation` | The 3 base turns are dropped in power-landing mode (`power * 3.6` only) | A low-power stop turns the wheel only a few degrees, so the spin looks dead | Yes |
| `bug-04` | Curious | `src/App.jsx` save effect | `showBoard` added to the effect dependencies | After a game ends, each Scoreboard visit saves the game again, and so does Back (2 extra rows per visit), so "Games" keeps climbing | No |
| `bug-05` | Curious | `src/game/reducer.js` SPIN/SPIN_END, `src/components/Wheel.jsx`, `src/App.jsx` | Hard only: (a) on every 2nd attempt the wheel slows as if stopping, then spins on 20% further; (b) when the spin ends on the fruit slice, `fruitIndex` is cleared so the fruit turns to meat | Hard looks rigged: the fruit is shown and spins, but the moment the dino reaches it, it becomes meat, so Hard can never be won. Every 2nd spin fakes a stop then moves on. Easy and Medium are fine | Yes (2 reducer tests) |
| `bug-06` | Curious | `src/game/reducer.js` SPIN | `targetIndex` uses this spin's rotation, not the wheel's total angle | Spin 1 is correct. From spin 2 on, the wheel stops on one slice and the game eats another (all modes) | No |
| `bug-07` | Intuitive | `src/App.jsx` `onPlayAgain` | RESET reuses `state.fruitIndex` instead of `placeFruit(slices)` | After Play Again the fruit is in the same slice every game (random only on first Start) | No |
| `bug-08` | Intuitive | `src/App.jsx` Result props | The win message gets `attempts + 1` | You win on attempt 3, the counter reads "3", and the message says "You won in 4 attempts" | No |
