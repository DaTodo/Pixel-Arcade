# Marsh Hunter — endless flock rounds

A ranked arcade hunting game using layered 2D Canvas graphics.

## Gameplay and controls

Each round opens with five swimming ducks spread across the pond.
There is no waiting timer. Mobile players hold the left joystick to rise
and aim, then tap FIRE. Desktop players aim with the mouse while hidden
and click to rise and fire, or use WASD/arrows and Shift to rise and Space
to fire. Release the joystick/keys after a round before flushing the next
flock. The game automatically reloads empty magazines; R reloads on desktop.

Once the player rises, the flock scatters along five separate trajectories and zigzags toward the top or either side. Missed ducks circle out of view for a brief delay, then reappear once for a final crossing pass.
Hit at least one before all ducks finish their second pass to advance. Hit zero to end the
run. Every duck hit adds exactly one to the cumulative score; a perfect flock earns five, with no bonus. Old points-based records stay isolated from new duck-count records. Every new round
starts with a full magazine. The speed multiplier increases smoothly
toward 3.2× initial speed, with no final round.

## File map

- `dist/marsh-settings.js`: flock size, speed, difficulty, points and other tuning.
- `dist/marsh-hunter.js`: model, input, hit checking, flight and round progression.
- `dist/marsh-renderer.js`: scenic background, animated ducks, foreground and HUD.
- `dist/marsh-audio.js`: original environmental and gameplay sound effects.
- `dist/main.js`: shared arcade integration and input.
- `dist/game-pages.js`, `dist/games.js`: metadata and game registry.
- `tests/marsh-hunter.mjs`: deterministic gameplay tests.

## How rounds work

`beginRound()` resets the state and creates the finite flock. While the
phase is waiting, the ducks drift within pond boundaries. The player
can wait as long as desired. When stance passes the rise threshold,
`flushFlock()` assigns every duck a distinct heading, speed, banking angle and rhythm. During flight, the heading oscillates smoothly. The first off-screen exit puts the bird into a non-targetable circling state. After a delay, the same bird returns for a second, cross-screen pass; only its second exit counts as an escape.
The shared `duckPose()` supplies both the renderer and hit test with
the same position. Hit or permanently escaped ducks never return. When the sum of
hits and escapes equals flock size, `finishRound()` shows a brief result;
then either advances the round or ends the hunt. The `needsRelease`
flag prevents a continuous joystick hold from unintentionally flushing
the next flock. `roundSpeed()` calculates a smoothly increasing difficulty.

## Tuning experiments

Edit `flockSize`, `flightSpeed`, `speedGrowth`, `maxSpeedMultiplier`,
`aimSpeed`, `scatterAngles`, `zigzagAngle`, `zigzagPeriod`, `returnDelay`, or `returnSpeedMultiplier` in settings on the demo branch. Start
the local server and refresh to test. The ranked server validates duck count against elapsed run time. If you change shot cooldown, flock size or round pause, update server validation before publishing.

## Ranked scores

Signed-in players receive a server-issued run ticket; the completed hunt submits only its duck count. The leaderboard supports all-time, week and month views. The server rejects impossible scores and stale or reused tickets. Guest and pre-ranking scores remain device-only. The existing XP policy applies, as with other ranked games. This is time-based plausibility protection, not full server-authoritative gameplay.

## Tests

Run `node tests/marsh-hunter.mjs`, `node tests/mobile-input.mjs`,
and `node tests/smoke.mjs`.
