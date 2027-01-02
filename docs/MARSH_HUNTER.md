# Marsh Hunter — complete arcade release

A local-score, five-round hunting game built from the Stage 1 marsh
environment. It uses smooth layered 2D Canvas graphics, not WebGL.
The account and ranked leaderboard systems are unchanged.

## Controls

Mobile: touch the left analog joystick to stand, move it to aim, tap
FIRE on the right, and release to crouch. Reload is automatic after
five shots. Desktop: move the mouse to aim and click to fire, or use
WASD/arrows, hold Shift to stand, and press Space to fire. R reloads.
Mouse activity raises the view for two seconds. Standing and shots
startle swimming ducks into flight. Sound uses the arcade toggle.

## File map and development stages

- `marsh-settings.js` — shared tuning: round targets, timer, ammo,
  joysticks, movement, lighting/animation, rendering cap and points.
- `marsh-hunter.js` — run state, analog input, stance, duck factory,
  behavior states, hit tests, scoring, reloads, and round progression.
- `marsh-renderer.js` — sky, forest, pond, swimming wakes, duck sprites,
  moving reeds, stance/weapon silhouette, muzzle flash, aim reticle and HUD.
- `marsh-audio.js` — original procedural ambient wind, duck calls,
  and arcade event sounds. No third-party audio or soundtrack.
- `games.js` — arcade registry and card artwork; `game-pages.js` —
  descriptions, machine-readable metadata and URLs. The SEO generator
  produces the HTML and sitemap. `main.js` connects the shared joystick
  and mouse to the game's model, lifecycle and audio.
- `tests/marsh-hunter.mjs` — verifies gameplay and five-round victory.

## How it works

The logical scene is 640 × 384. The physical Canvas buffer can be larger
(up to 1600 pixels wide). Rendering paints background to foreground:
sky/trees → pond/reflections → ducks → reeds → view weapon/reticle/HUD.
The viewport rises by shifting foreground reeds down as the stance
fraction moves from 0 to 1. The player's aim remains in logical pixels.

On a phone the raw analog stick vector is connected directly to
`setJoystick(x,y,held)`. The center still stands up; the vector determines
aim velocity. On a computer, keyboard movements update the same coordinates,
and mouse pointer positions are converted from display pixels into logical
coordinates. The game loop updates motion by speed × dt, independent of FPS.

Each duck has x/y, direction, speed, animation phase, decision timer,
and a state: flight, swim, landing, takeoff or hit. Flight and landing
heights smoothly change. The shared `duckPose()` in settings gives
display position and scale to both rendering and collision. Fire tests
reticle overlap with current duck position, awards one hit maximum,
and prevents firing from cover, during cooldown or while reloading.

Five rounds have targets of 5, 7, 9, 11, and 13 ducks in 45 seconds each.
Targets advance immediately on completion with a short break, and award
a remaining-time bonus. Flying ducks earn 150, swimmers 100, plus a capped
streak bonus. Round timeout ends the run. The final result displays
accuracy. This is intentionally a fictional arcade mechanic, not a
real-world weapons or hunting simulator.

## Tuning experiments

Change `aimSpeed`, `roundSeconds`, `roundTargets`, `flightSpeed`,
`swimSpeed`, `riseRate`, `magazine`, or `reloadSeconds` in settings.
On demo, save and refresh to test. No SQL changes are necessary.

## Tests

```sh
node tests/marsh-hunter.mjs
node tests/mobile-input.mjs
node tests/smoke.mjs
```

Simulation tests cover the full five-round sequence, hit/miss, ammo,
reload, cooldown, stance, duck behavior, and timer loss. Visual and
phone usability remain manual playtesting tasks.
