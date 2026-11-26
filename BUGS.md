# Bug answer key

Branch `bug-hunt` only (never on `main`). One commit and one tag per bug; `bug-final` has all of them.
Each commit adds its own entry below.

| Tag | Category | File | Bug | What the player sees | Caught by `npm test`? |
|---|---|---|---|---|---|
| `bug-01` | Obvious | `src/game/scores.js` `buildBoard` | Sort order reversed (`b.attempts - a.attempts`) | The Scoreboard puts the slowest win at #1 | Yes |
| `bug-02` | Obvious | `src/game/logic.js` `isOutOfAttempts` | `>=` changed to `>` | You get one extra spin and the counter reads "7 / 6" before the loss | Yes |
| `bug-03` | Obvious | `src/game/logic.js` `powerToRotation` | The 3 base turns are dropped in power-landing mode (`power * 3.6` only) | A low-power stop turns the wheel only a few degrees, so the spin looks dead | Yes |
| `bug-04` | Curious | `src/App.jsx` save effect | `showBoard` added to the effect dependencies | After a game ends, each Scoreboard visit saves the game again, and so does Back (2 extra rows per visit), so "Games" keeps climbing | No |
