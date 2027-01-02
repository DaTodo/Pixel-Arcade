// ===== MARSH HUNTER SETTINGS =====
// The renderer and simulation share these logical coordinates. Changing the
// displayed resolution does not change the world or duck movement speeds.
export const MARSH = Object.freeze({
    width: 640,
    height: 384,
    horizon: 150,
    flyingDucks: 5,
    swimmingDucks: 4,
    flightSpeed: [42, 79],       // logical pixels per second
    swimSpeed: [8, 16],
    flightHeight: [40, 126],
    swimHeight: [190, 276],
    riseRate: 4.5,               // how quickly the viewer stands/crouches
    windSpeed: 1.4,               // grass animation rate
    waterSpeed: 0.8,
    maxRenderWidth: 1600         // cap physical rendering cost on mobile
});
