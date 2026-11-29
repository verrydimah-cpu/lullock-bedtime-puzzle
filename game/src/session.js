// The session clock: one slow arc from a bright, awake evening to deep night.
// There is no countdown shown and nothing to beat — this module only shapes how
// the light, the colour and the sound soften as the minutes pass, and when the
// breathing cue takes over. A full puzzle phase lasts about four minutes.

export const PUZZLE_SECONDS = 240;
export const BREATHE_CYCLES = 4;

/** Breathing rhythm in seconds: a slow in-breath, a soft hold, a longer out-breath. */
export const BREATH_IN = 4;
export const BREATH_HOLD = 2;
export const BREATH_OUT = 5;
export const BREATH_CYCLE = BREATH_IN + BREATH_HOLD + BREATH_OUT;

export const PHASE_PUZZLE = 'puzzle';
export const PHASE_BREATHING = 'breathing';
export const PHASE_GOODNIGHT = 'goodnight';

/** A gentle ease that starts and ends slowly, so nothing ever jumps. */
export function easeInOut(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * How far the evening has dimmed at puzzle-progress `p` (0..1): brightness and
 * saturation both sink, and the palette slides toward deep night blue.
 */
export function dimmingAt(p) {
  const e = easeInOut(p);
  return {
    eased: e,
    brightness: 1 - 0.72 * e,
    saturation: 1 - 0.55 * e,
    nightfall: e,
  };
}

/** Which breathing moment a breathing-phase clock is in, and how far through it. */
export function breathAt(seconds) {
  const cycle = Math.floor(seconds / BREATH_CYCLE);
  const within = seconds - cycle * BREATH_CYCLE;
  if (cycle >= BREATHE_CYCLES) return { phase: 'done', cycle, within: 0, portion: 1 };
  if (within < BREATH_IN) return { phase: 'in', cycle, within, portion: within / BREATH_IN };
  if (within < BREATH_IN + BREATH_HOLD) {
    return { phase: 'hold', cycle, within: within - BREATH_IN, portion: (within - BREATH_IN) / BREATH_HOLD };
  }
  return {
    phase: 'out',
    cycle,
    within: within - BREATH_IN - BREATH_HOLD,
    portion: (within - BREATH_IN - BREATH_HOLD) / BREATH_OUT,
  };
}

/** The words shown for a breathing moment. */
export function breathWords(moment) {
  if (moment.phase === 'in') return 'breathe in…';
  if (moment.phase === 'hold') return 'hold, softly…';
  if (moment.phase === 'out') return 'breathe out…';
  return '';
}

/**
 * The radius of the breathing circle as a fraction of its full size: it swells
 * on the in-breath, rests on the hold, and settles back on the out-breath.
 */
export function breathRadius(moment) {
  if (moment.phase === 'in') return 0.55 + 0.45 * easeInOut(moment.portion);
  if (moment.phase === 'hold') return 1;
  if (moment.phase === 'out') return 1 - 0.45 * easeInOut(moment.portion);
  return 0.55;
}
