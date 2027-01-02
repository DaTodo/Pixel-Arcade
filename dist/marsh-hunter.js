import { MARSH } from './marsh-settings.js';
import { drawMarsh, prepareMarshCanvas } from './marsh-renderer.js';

// ===== SIMULATION =====
// A duck is only data: position, speed, direction, type and animation phase.
// It does not know about the browser canvas or user interface.
const between = (rng, [a, b]) => a + rng() * (b - a);
export function createDuck(type, rng = Math.random, initial = true) {
    const flying = type === 'flight';
    const direction = rng() < .5 ? -1 : 1;
    return {
        type, direction,
        x: initial ? between(rng, [40, MARSH.width - 40]) : direction === 1 ? -55 : MARSH.width + 55,
        y: between(rng, flying ? MARSH.flightHeight : MARSH.swimHeight),
        speed: between(rng, flying ? MARSH.flightSpeed : MARSH.swimSpeed),
        phase: rng() * Math.PI * 2,
        female: rng() < .45
    };
}

export class MarshHunter {
    constructor(api, rng = Math.random) {
        this.api = api;
        this.rng = rng;             // injectable for repeatable automated tests
        this.keys = api.keys;
        this.score = 0;             // scoring is a future stage
        this.hp = 1;                // common arcade model contract
        this.over = false;
        this.elapsed = 0;
        this.p = { x: MARSH.width / 2, y: MARSH.height / 2, rise: 0 };
        this.ducks = [
            ...Array.from({length: MARSH.flyingDucks}, () => createDuck('flight', rng)),
            ...Array.from({length: MARSH.swimmingDucks}, () => createDuck('swim', rng))
        ];
    }

    // ===== UPDATE: GAME STATE ONLY =====
    // dt is time in seconds. Clamp to prevent a large jump after a slow frame.
    update(dt) {
        dt = Math.max(0, Math.min(.05, dt));
        this.elapsed += dt;

        // Stage 1 lets you preview the view from a standing position.
        // The same shared input set handles desktop and the left mobile stick.
        const held = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
            .some(key => this.keys.has(key));
        const target = held ? 1 : 0;
        const difference = target - this.p.rise;
        this.p.rise += Math.sign(difference) * Math.min(Math.abs(difference), dt * MARSH.riseRate);

        for (const duck of this.ducks) {
            duck.x += duck.direction * duck.speed * dt;
            if (duck.x > MARSH.width + 60 || duck.x < -60) {
                Object.assign(duck, createDuck(duck.type, this.rng, false));
            }
        }

        this.api.hud?.('ENVIRONMENT PREVIEW', this.p.rise > .5 ? 'STANDING' : 'HIDDEN',
            this.ducks.length + ' DUCKS');
    }

    // ===== DRAW: VISUALS ONLY =====
    draw(ctx) {
        const size = prepareMarshCanvas(ctx);
        ctx.save();
        ctx.setTransform(size.width / MARSH.width, 0, 0, size.height / MARSH.height, 0, 0);
        drawMarsh(ctx, this.elapsed, this.p.rise, this.ducks);
        ctx.restore();
    }
}
