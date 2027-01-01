# Touch and small-screen play
All six games keep their existing keyboard bindings. On smaller screens and touch-capable devices, the arcade shows an analog joystick (except Sky Courier), with separate action buttons for Star Assault, Dungeon Legends and Dungeon Depths. A small push moves slowly and a full push moves at the keyboard's top speed, in any direction. Last Survivor and Fox in the Chicken Pen need movement only. Sky Courier accepts a tap/click on the canvas or BOOST. In Dungeon Depths the joystick walks and turns, and dragging the playfield looks around. Simultaneous pointers and keyboard input are independent; cancellation, pause, loss of focus, and visibility changes clear held inputs.

Dungeon Depths shows only the buttons that apply: CROUCH and USE while exploring, GUARD and SKILL in combat. In landscape, one button drinks a potion while exploring and becomes MORE in combat, which opens Dash, the class bonus, Withdraw, Next target, Potion and Disengage.

## Landscape
Turning a phone sideways on a game page opens the game view and turning it back closes it. A running game is paused during the turn. Exit view keeps the normal page until the phone is upright again. The playfield fills the height of the screen and the controls float in the side space. A touch in the left part of the screen, outside the joystick, moves the joystick to the thumb.

The view fills the browser page first and then asks for the Fullscreen API. Browsers that refuse it on rotation get a second request on the next tap. Browsers without element fullscreen, such as Safari on iPhone, keep the page-filling view with the browser's own bars. Browser scrolling and zoom remain available outside the controls.

## Verification
Run `node tests/mobile-input.mjs`, `node tests/smoke.mjs` and `npm run test:seo`. Test actual Chrome on Android/Chromebook, Safari on iPhone/iPad, and desktop Chrome. In portrait and landscape, confirm start/restart, pause/resume, touch movement, slow and full joystick pushes, movement plus FIRE/SWORD, Sky boost, upgrade selection, rotation in both directions mid-game, fullscreen/fallback exit, backgrounding, and guest versus ranked play. Confirm a 320px-wide screen does not horizontally scroll and account inputs remain usable. Device performance and OS fullscreen behavior require physical-device checking.
