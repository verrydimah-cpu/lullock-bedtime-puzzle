// Boot and the one slow loop of Lullock. A session is a single arc: the rings
// turn under the player's hands while the light dims and the drone quiets,
// then — when every moon is home, or the evening simply runs its course — the
// breathing cue closes the night. No score, no clock on show, no way to fail.
//
// ?shot=start|dim|near|breathe stages a fixed moment of that arc instead of
// running the loop, paints it twice and sets window.__shotReady.
import { createRings, stepRings, nudgeRing, dragRingTo, releaseRing, allSettled } from './rings.js';
import {
  PUZZLE_SECONDS, PHASE_PUZZLE, PHASE_BREATHING, PHASE_GOODNIGHT,
  dimmingAt, breathAt,
} from './session.js';
import { createAmbient } from './audio.js';
import { createRenderer } from './render.js';
import { stageScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('sky');
const status = document.getElementById('status');
const skipButton = document.getElementById('skip');
const renderer = createRenderer(canvas);
const ambient = createAmbient();

function newSession() {
  return {
    phase: PHASE_PUZZLE,
    puzzleElapsed: 0,
    breathElapsed: 0,
    ringsState: createRings(),
    selected: 0,
  };
}

function viewOf(session, time) {
  const progress = Math.min(1, session.puzzleElapsed / PUZZLE_SECONDS);
  const nightfall = session.phase === PHASE_PUZZLE ? dimmingAt(progress).nightfall : 1;
  return {
    ringsState: session.ringsState,
    phase: session.phase,
    dimming: dimmingAt(session.phase === PHASE_PUZZLE ? progress : 1),
    breathMoment: breathAt(session.breathElapsed),
    time,
    settled: allSettled(session.ringsState),
    nightfall,
  };
}

function runShot(name) {
  const session = newSession();
  stageScene(name, session);
  if (name === 'breathe' || name === 'near' || name === 'dim') {
    // Let the easing settle so the staged frame is still and honest.
    for (let i = 0; i < 90; i += 1) stepRings(session.ringsState, 1 / 30, 0);
  }
  skipButton.style.display = 'none';
  let painted = 0;
  function paint() {
    renderer.draw(viewOf(session, 1.2));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runSession() {
  const session = newSession();
  let last = performance.now();
  let announcedPhase = session.phase;

  function announce(message) {
    status.textContent = message;
  }

  function beginBreathing() {
    if (session.phase !== PHASE_PUZZLE) return;
    session.phase = PHASE_BREATHING;
    session.breathElapsed = 0;
    skipButton.style.display = 'none';
    announce('The moons are home. Breathe in, hold, breathe out.');
  }
  skipButton.addEventListener('click', () => {
    ambient.start();
    beginBreathing();
  });

  // --- gentle hands: drag a ring around the centre, or tap its side to turn
  // it one tile. The keyboard does the same, ring by ring.
  let drag = null;
  function centre() {
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 + 8 };
  }
  function ringIndexAt(x, y) {
    const c = centre();
    const d = Math.hypot(x - c.x, y - c.y);
    const outerR = Math.min(window.innerWidth, window.innerHeight) * 0.335;
    if (d > outerR || d < outerR * 0.12) return -1;
    return Math.min(3, Math.floor((outerR - d) / (outerR / 4)));
  }
  function pointerAngle(x, y) {
    const c = centre();
    return Math.atan2(y - c.y, x - c.x);
  }
  canvas.addEventListener('pointerdown', (event) => {
    ambient.start();
    if (session.phase !== PHASE_PUZZLE) return;
    const index = ringIndexAt(event.clientX, event.clientY);
    if (index < 0) return;
    session.selected = index;
    drag = {
      index,
      startPointer: pointerAngle(event.clientX, event.clientY),
      startRing: session.ringsState.rings[index].angle,
      moved: 0,
      x: event.clientX,
    };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || session.phase !== PHASE_PUZZLE) return;
    const a = pointerAngle(event.clientX, event.clientY);
    let delta = a - drag.startPointer;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    drag.moved = Math.max(drag.moved, Math.abs(delta));
    dragRingTo(session.ringsState, drag.index, drag.startRing + delta);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!drag) return;
    if (session.phase === PHASE_PUZZLE) {
      if (drag.moved < 0.03) {
        // A tap: turn one tile, clockwise on the right, back on the left.
        const c = centre();
        nudgeRing(session.ringsState, drag.index, event.clientX >= c.x ? 1 : -1);
      } else {
        releaseRing(session.ringsState, drag.index);
      }
    }
    drag = null;
  });
  window.addEventListener('keydown', (event) => {
    ambient.start();
    if (session.phase !== PHASE_PUZZLE) return;
    if (event.key === 'ArrowDown') session.selected = Math.min(3, session.selected + 1);
    else if (event.key === 'ArrowUp') session.selected = Math.max(0, session.selected - 1);
    else if (event.key === 'ArrowRight') nudgeRing(session.ringsState, session.selected, 1);
    else if (event.key === 'ArrowLeft') nudgeRing(session.ringsState, session.selected, -1);
    else return;
    event.preventDefault();
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    if (session.phase === PHASE_PUZZLE) {
      session.puzzleElapsed += dt;
      const progress = Math.min(1, session.puzzleElapsed / PUZZLE_SECONDS);
      stepRings(session.ringsState, dt, progress * progress * 0.5);
      if (progress >= 1 && !allSettled(session.ringsState)) {
        // The evening is over: every ring is drawn the last of the way home.
        for (const ring of session.ringsState.rings) {
          ring.target = Math.round(ring.target / (Math.PI * 2)) * Math.PI * 2;
        }
      }
      if (session.ringsState.settledFor > 2.5 && progress > 0.2) beginBreathing();
      ambient.setNightfall(dimmingAt(progress).nightfall);
    } else if (session.phase === PHASE_BREATHING) {
      session.breathElapsed += dt;
      if (breathAt(session.breathElapsed).phase === 'done') {
        session.phase = PHASE_GOODNIGHT;
        ambient.hush();
      }
    }
    if (session.phase !== announcedPhase) {
      announcedPhase = session.phase;
      if (announcedPhase === PHASE_GOODNIGHT) announce('Good night.');
    }
    renderer.draw(viewOf(session, now / 1000));
  }

  announce('Lullock. Turn the rings gently, and let the evening dim.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runSession();
