# Marsh Hunter — Stage 1: environment foundation

This is an unranked preview on the demo branch. It does not yet include
aiming, firing, ammunition or scoring. Hold the joystick or a movement
key to stand over the foreground reeds; release it to crouch.

## What the files do

- `dist/marsh-settings.js`: shared constants (duck counts, movement speeds,
  water/grass animation, camera rise speed and rendering-resolution cap).
- `dist/marsh-hunter.js`: simulation and arcade adapter. A constructor creates
  the run-local state. `update(dt)` advances positions and stance. `draw(ctx)`
  transfers state to the renderer. It never submits online scores.
- `dist/marsh-renderer.js`: draws scenery from far to near using Canvas 2D.
  Each function has one visual job. Motion is based on elapsed time;
  the fixed scenery uses deterministic hash values rather than random values
  every frame.
- `dist/games.js` registers the game; `dist/game-pages.js` provides its URL,
  description and controls; the SEO script builds the static page.
- `dist/main.js` maps the existing joystick/keyboard input into the game.
  The preview hides the action button to avoid suggesting firing is ready.

## Core ideas

The logical scene is 640 × 384. The physical canvas buffer can be larger,
up to 1600 pixels wide, so art remains smooth on high-resolution displays.
This is layered 2D rather than true 3D; it does not require a WebGL engine.

The screen is redrawn in the order sky/trees → pond/reflections → swimming
ducks → flying ducks → reeds. Far objects are drawn first, and the close
reeds cover them. When the player stands, the reeds move down, while the
duck positions stay consistent. This small parallax effect creates depth.

Each duck is an object with a type, x/y location, horizontal direction,
speed, animation phase and plumage variation. When a duck leaves the view,
a new duck of the same type enters from one of the sides. Flying wings and
swimming ripples are purely visual; they never affect the simulation.

The shared game loop runs update and draw every animation frame. If a duck
travels at 60 logical pixels per second, at 60 FPS it moves 1 pixel per
frame: speed × dt (dt ≈ 1/60). This keeps speeds independent of screen refresh.

## Try changing values

In marsh-settings.js:
- flyingDucks: 5; swimmingDucks: 4
- flightSpeed: [42, 79], swimSpeed: [8, 16] (pixels/second).
- riseRate: 4.5 (higher is a quicker stand/crouch transition).
- windSpeed: 1.4 and waterSpeed: .8 (animation).
- maxRenderWidth: 1600 (higher can cost mobile performance).

After editing, save, refresh the local demo, and restart Marsh Hunter.

## Test

```sh
node tests/marsh-hunter.mjs
node tests/mobile-input.mjs
node tests/smoke.mjs
```

Stage 2 will use the left joystick to update actual aim, separating
the aiming state from the viewpoint and adding a reticle.
