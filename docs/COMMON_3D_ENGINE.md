# RetroPlayForge Common 3D Engine — migration 1

The common engine is used by both Dungeon Depths and After the Bell on the
demo branch. It is not a third game or a copy of either existing game.
The official campaign and enemy JSON files remain unchanged. The public
arcade's 2D games are not part of this migration.

## Where to look

| Module | Responsibility |
| --- | --- |
| `dist/engine/session.js` | Engine3D: lifecycle, shared time, input, world load, player interaction, objective gates, render lifecycle, trusted system hooks |
| `dist/engine/world.js` | EngineWorld and EntityStore: live run data grouped by role, stable IDs within a floor, component queries and attachments |
| `dist/engine/grid.js` | Common grid collision/movement, pathfinding, terrain heights, direction math, hinge geometry |
| `dist/engine/perception.js` | Shared line/visibility samples, furniture occlusion, viewing angle |
| `dist/engine/schema.js` | Shared level metadata, spawns, exits, doors, enemy and item placement compilation |
| `dist/engine/scene.js` | Common Three.js load, scene/resources, instancing, camera transforms, model/decoration presentation, GPU canvas sizing and disposal |
| `dist/engine/game-loader.js` | Profile registration, validated-data and renderer startup, stale-run guard, graphics fallback and cleanup |
| `dist/engine/arcade-games.js` | The two registered game profiles, selecting distinct rules and rendering themes |

The original imports remain usable: `raycast.js` and `after-bell.js` retain
their game-specific geometry interfaces, which call the same grid solver.
The two game classes now extend Engine3D and implement their own
`stepFrame(dt)` rule tick. They still use their existing maps, character
stats, AI, physics policy, UI, audio and art. Studio's shared event runtime,
collision boxes and JSON authoring remain supported.

## Entity components

Access the current floor's live player, enemies, pickups, doors, props,
decorations, chests, lights, and exit through `game.entities`. A query
returns entity IDs, roles and components that reference the actual game state.

```js
for (const entity of game.entities.query('transform', 'ai')) {
  console.log(entity.id, entity.record.x, entity.record.y);
}
```

Attach or detach an additional component using `game.entities.attach(record,
name, component)` and `detach(record, name)`. Floor transitions construct a
fresh world; IDs are per floor, not persistent save identifiers.
Treat blueprint decoration/light records as read-only. Use validated Studio
JSON for level authoring, not mutations to these definitions.

The player has a live health component and Dungeon's existing inventory
component; enemies expose their own combat state. An optional trusted-code
system can register an update hook using `game.addSystem(name, {phase:
'before' or 'after', update(game, dt) {...}})`. These hooks are not an
arbitrary JavaScript feature in Studio.

## Testing the demo

1. Pull or download the `demo` branch from GitHub.
2. Run its existing **Run-Demo.bat** on Windows, or use
   `node scripts/demo-server.mjs`. This serves loopback only, doesn't deploy,
   and disables cloud accounts and scores.
3. Play both 3D games: movement, doors, combat, pickups, light, stealth,
   hiding, and transitions. Use the same layouts/controls as before.
4. Run `node tests/common-engine.mjs` to test the common APIs.
5. Run `node tests/studio-game-builder.mjs` and the other regression scripts.
   `THREE_MODULE` can point to the pinned Three.js 0.160.1 local module for
   the additional real Three.js tests; without it, tests use pure simulation
   and fake GPU interfaces.

The migration is deliberately compatible with the existing Studio and
doesn't change production access checks, Cloudflare configuration, R2,
Supabase or published game data.

## Remaining separation

The games still have separate *rule modules*: Dungeon's dice/turn combat,
classes, inventory progression and light-driven awareness; Bell's chase,
hiding, battery, stamina and single-monitor objectives. Environment builders
and HUD layouts are themed adapters, sharing scene primitives and GPU
lifecycle. The current registry is code-defined; arbitrary new games still
need a compatible profile, and Studio's reusable templates still select one
of the two original rule sets. The next migration should extract these
rules into composable systems and expose the compatible component/system
profiles through a validated game configuration. No full general-purpose
physics, scripting, editor or 3D browser test is claimed in this migration.
