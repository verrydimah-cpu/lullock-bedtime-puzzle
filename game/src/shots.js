// Deterministic scenes for screenshots, behind ?shot=start|dim|near|breathe.
// Each scene sets the session clock and the rings to a fixed, honest moment of
// a real session — the bright opening, the mid-evening dim, the nearly-settled
// dark, and the breathing cue — so a picture can be taken without waiting the
// four minutes a live session takes to unfold.
import { PUZZLE_SECONDS, PHASE_BREATHING, PHASE_PUZZLE } from './session.js';

const SCENES = {
  // The opening: full evening light, rings well away from rest.
  start: { progress: 0, steps: null, phase: PHASE_PUZZLE, breathSeconds: 0 },
  // Mid-session: half dimmed, two rings already home, two still wandering.
  dim: { progress: 0.5, steps: [0, 1, 0, -1], phase: PHASE_PUZZLE, breathSeconds: 0 },
  // Late: nearly dark, every ring a breath away from rest.
  near: { progress: 0.9, steps: [0, 0, 0, 1], phase: PHASE_PUZZLE, breathSeconds: 0 },
  // The close: deep night, mid in-breath of the second cycle.
  breathe: { progress: 1, steps: [0, 0, 0, 0], phase: PHASE_BREATHING, breathSeconds: 13 },
};

/** Apply the named scene to a fresh session state; unknown names give start. */
export function stageScene(name, session) {
  const scene = SCENES[name] ?? SCENES.start;
  session.phase = scene.phase;
  session.puzzleElapsed = scene.progress * PUZZLE_SECONDS;
  session.breathElapsed = scene.breathSeconds;
  if (scene.steps) {
    session.ringsState.rings.forEach((ring, i) => {
      ring.angle = scene.steps[i] * ring.step;
      ring.target = ring.angle;
    });
  }
  return scene;
}
