// The puzzle itself: four concentric rings of night-sky tiles. Each ring
// carries small stars, one crescent moon and one bright guide star. When every
// ring is turned so its moon and guide star rest on the moonbeam at the top,
// the pattern lines up and the session can drift into the breathing cue.
//
// Rings never snap or punish: a turn eases toward its resting place, a very
// slow drift keeps the sky alive, and as the evening deepens a gentle pull
// helps each ring settle home — a tired player always arrives.

export const RING_COUNT = 4;

/** Tiles on each ring, from the outermost inward. */
export const RING_TILES = [12, 10, 8, 6];

/** Where each ring starts, in tile steps from its resting place. */
const START_STEPS = [3, -2, 2, -1];

/** How far a ring may sit from rest and still count as settled, in radians. */
const SETTLE_TOLERANCE = 0.045;

/** The moonbeam rests at the top of the circle. */
export const BEAM_ANGLE = -Math.PI / 2;

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export function createRings() {
  const rings = RING_TILES.map((tiles, i) => ({
    tiles,
    step: (Math.PI * 2) / tiles,
    // The tile index that holds this ring's crescent moon.
    moonTile: (i * 3 + 1) % tiles,
    // The tile index that holds the bright guide star, opposite the moon.
    starTile: (i * 3 + 1 + Math.floor(tiles / 2)) % tiles,
    // Current rotation in radians; the resting place is rotation 0, where the
    // moon tile sits exactly on the beam.
    angle: 0,
    // Where the easing motion is heading.
    target: 0,
    // A slow personal drift, so the sky never feels frozen.
    drift: (i % 2 === 0 ? 1 : -1) * (0.006 + i * 0.002),
  }));
  for (let i = 0; i < rings.length; i += 1) {
    rings[i].angle = START_STEPS[i] * rings[i].step;
    rings[i].target = rings[i].angle;
  }
  return { rings, settledFor: 0 };
}

/** The world angle of a tile's centre on a ring. */
export function tileAngle(ring, tile) {
  // Tile 0 is drawn at the beam; the moon tile rests on the beam at angle 0.
  return BEAM_ANGLE + ring.angle + (tile - ring.moonTile) * ring.step;
}

/** How far a ring is from its resting place, wrapped to [-PI, PI]. */
export function ringError(ring) {
  return wrapAngle(ring.target);
}

/** How far a ring's current angle sits from rest, in [0, PI]. */
export function ringHomeGap(ring) {
  return Math.abs(wrapAngle(ring.angle));
}

/** True when every ring rests on the beam. */
export function allSettled(state) {
  return state.rings.every((ring) => Math.abs(wrapAngle(ring.angle)) < SETTLE_TOLERANCE);
}

/** Turn a ring by whole tile steps (positive turns clockwise), easing later. */
export function nudgeRing(state, index, steps) {
  const ring = state.rings[index];
  ring.target = wrapAngle(ring.target + steps * ring.step);
  // Keep the target near the current angle so the ease stays short and calm.
  while (ring.target - ring.angle > Math.PI) ring.target -= Math.PI * 2;
  while (ring.target - ring.angle < -Math.PI) ring.target += Math.PI * 2;
}

/** Set a ring's resting target from a free drag angle, in radians. */
export function dragRingTo(state, index, angle) {
  const ring = state.rings[index];
  ring.target = angle;
  ring.angle = angle;
}

/** On release, a dragged ring eases to its nearest tile resting place. */
export function releaseRing(state, index) {
  const ring = state.rings[index];
  const steps = Math.round(ring.target / ring.step);
  ring.target = steps * ring.step;
}

/**
 * Advance the rings: ease toward targets, breathe with the slow drift, and —
 * as `pull` grows with the dimming — lean ever so gently toward rest.
 */
export function stepRings(state, dt, pull) {
  for (const ring of state.rings) {
    ring.target += ring.drift * dt * (1 - pull);
    if (pull > 0) {
      const home = wrapAngle(-ring.target);
      ring.target += home * Math.min(1, pull * 0.25 * dt);
    }
    const gap = ring.target - ring.angle;
    ring.angle += gap * Math.min(1, dt * 3.2);
  }
  if (allSettled(state)) state.settledFor += dt;
  else state.settledFor = 0;
}
