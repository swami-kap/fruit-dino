# Bug answer key

Branch `bug-hunt` only (never on `main`). One commit and one tag per bug; `bug-final` has all of them.
Each commit adds its own entry below.

| Tag | Category | File | Bug | What the player sees | Caught by `npm test`? |
|---|---|---|---|---|---|
| `bug-01` | Obvious | `src/game/scores.js` `buildBoard` | Sort order reversed (`b.attempts - a.attempts`) | The Scoreboard puts the slowest win at #1 | Yes |
| `bug-02` | Obvious | `src/game/logic.js` `isOutOfAttempts` | `>=` changed to `>` | You get one extra spin and the counter reads "7 / 6" before the loss | Yes |
