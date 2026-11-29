// The painter: a night sky, four soft rings of star-and-moon tiles around a
// quiet centre, and — at the end — one slow breathing circle. Every colour is
// mixed between an awake-evening palette and a deep-night palette by the
// session's nightfall, so the whole scene dims and cools without any jump.
import { ringHomeGap, tileAngle } from './rings.js';
import { breathRadius, breathWords, PHASE_BREATHING, PHASE_GOODNIGHT } from './session.js';

const EVENING = {
  skyTop: [88, 92, 150],
  skyBottom: [168, 152, 196],
  ringFace: [196, 188, 226],
  ringEdge: [226, 218, 244],
  tileLine: [140, 132, 186],
  star: [250, 240, 205],
  moon: [252, 244, 214],
  ink: [240, 238, 252],
  faintInk: [205, 200, 232],
  beam: [255, 246, 205],
  glow: [255, 240, 190],
};
const NIGHT = {
  skyTop: [7, 10, 30],
  skyBottom: [16, 22, 52],
  ringFace: [38, 44, 82],
  ringEdge: [66, 74, 118],
  tileLine: [30, 36, 68],
  star: [168, 176, 214],
  moon: [206, 208, 188],
  ink: [168, 176, 208],
  faintInk: [110, 118, 158],
  beam: [190, 196, 170],
  glow: [170, 178, 150],
};

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}
function css(rgb, alpha = 1) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}
function palette(nightfall) {
  const out = {};
  for (const key of Object.keys(EVENING)) out[key] = mix(EVENING[key], NIGHT[key], nightfall);
  return out;
}

/** Fixed background stars: a small seeded scatter, the same sky every visit. */
const SKY_STARS = (() => {
  const stars = [];
  let seed = 20261129;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 110; i += 1) {
    stars.push({ x: next(), y: next(), r: 0.6 + next() * 1.5, phase: next() * Math.PI * 2 });
  }
  return stars;
})();

function drawSparkle(ctx, x, y, r, colour, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

function drawCrescent(ctx, x, y, r, colour, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  // Two overlapping circles filled even-odd leave just the crescent behind.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.52, y - r * 0.3, r * 0.76, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawSky(w, h, pal, view) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, css(pal.skyTop));
    grad.addColorStop(1, css(pal.skyBottom));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (const star of SKY_STARS) {
      const twinkle = 0.55 + 0.45 * Math.sin(view.time * 0.4 + star.phase);
      const alpha = (0.25 + 0.55 * view.dimming.nightfall) * twinkle;
      drawSparkle(ctx, star.x * w, star.y * h, star.r * 2.2, css(pal.star), alpha);
    }
  }

  function drawBeam(cx, cy, outerR, pal, view) {
    const settled = view.settled ? 0.5 : 0.22;
    const grad = ctx.createLinearGradient(cx, cy - outerR - 30, cx, cy);
    grad.addColorStop(0, css(pal.beam, settled + 0.18 * view.dimming.nightfall));
    grad.addColorStop(1, css(pal.beam, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - outerR * 0.09, cy - outerR - 34);
    ctx.lineTo(cx + outerR * 0.09, cy - outerR - 34);
    ctx.lineTo(cx + outerR * 0.27, cy);
    ctx.lineTo(cx - outerR * 0.27, cy);
    ctx.closePath();
    ctx.fill();
  }

  function drawRing(cx, cy, innerR, outerR, ring, pal, view) {
    const midR = (innerR + outerR) / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = css(pal.ringFace, 0.85);
    ctx.fill();
    ctx.strokeStyle = css(pal.ringEdge, 0.8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = css(pal.tileLine, 0.65);
    ctx.lineWidth = 1;
    for (let tile = 0; tile < ring.tiles; tile += 1) {
      const a = tileAngle(ring, tile) - ring.step / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
      ctx.stroke();
    }

    const nearHome = ringHomeGap(ring) < 0.06;
    for (let tile = 0; tile < ring.tiles; tile += 1) {
      const a = tileAngle(ring, tile);
      const x = cx + Math.cos(a) * midR;
      const y = cy + Math.sin(a) * midR;
      const size = (outerR - innerR) * 0.26;
      if (tile === ring.moonTile) {
        if (nearHome) drawSparkle(ctx, x, y, size * 2.4, css(pal.glow), 0.35);
        drawCrescent(ctx, x, y, size, css(pal.moon), 0.95);
      } else if (tile === ring.starTile) {
        if (nearHome) drawSparkle(ctx, x, y, size * 2.6, css(pal.glow), 0.4);
        drawSparkle(ctx, x, y, size * 1.15, css(pal.star), 0.95);
      } else if ((tile * 7 + ring.tiles) % 3 === 0) {
        drawSparkle(ctx, x, y, size * 0.62, css(pal.star), 0.55);
      } else {
        ctx.fillStyle = css(pal.star, 0.4);
        ctx.beginPath();
        ctx.arc(x, y, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPuzzle(w, h, view) {
    const pal = view.pal;
    const cx = w / 2;
    const cy = h / 2 + 8;
    const outerR = Math.min(w, h) * 0.335;
    drawBeam(cx, cy, outerR, pal, view);
    const band = outerR / view.ringsState.rings.length;
    for (let i = view.ringsState.rings.length - 1; i >= 0; i -= 1) {
      drawRing(cx, cy, outerR - band * (i + 1), outerR - band * i, view.ringsState.rings[i], pal, view);
    }
    // The quiet centre: a small sleeping moon.
    drawCrescent(ctx, cx, cy, band * 0.21, css(pal.moon, 0.9), 0.9);
    ctx.textAlign = 'center';
    ctx.fillStyle = css(pal.ink, 0.92);
    ctx.font = `300 ${Math.round(Math.min(w, h) * 0.045)}px Georgia, 'Times New Roman', serif`;
    ctx.fillText('L u l l o c k', cx, cy - outerR - 46);
    ctx.font = `italic 300 ${Math.round(Math.min(w, h) * 0.021)}px Georgia, serif`;
    ctx.fillStyle = css(pal.faintInk, 0.9);
    const hint = view.settled
      ? 'all the moons are home — rest now'
      : 'turn the rings, gently · let each moon rest on the light';
    ctx.fillText(hint, cx, cy + outerR + 52);
  }

  function drawBreathing(w, h, view) {
    const pal = view.pal;
    const cx = w / 2;
    const cy = h / 2;
    const moment = view.breathMoment;
    const maxR = Math.min(w, h) * 0.21;
    const r = maxR * breathRadius(moment);
    const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.7);
    halo.addColorStop(0, css(pal.beam, 0.20));
    halo.addColorStop(1, css(pal.beam, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(cx - r * 1.8, cy - r * 1.8, r * 3.6, r * 3.6);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = css(pal.ringFace, 0.5);
    ctx.fill();
    ctx.strokeStyle = css(pal.ringEdge, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    drawCrescent(ctx, cx, cy, r * 0.3, css(pal.moon, 0.9), 0.9);
    ctx.textAlign = 'center';
    ctx.fillStyle = css(pal.ink, 0.95);
    ctx.font = `300 ${Math.round(Math.min(w, h) * 0.04)}px Georgia, serif`;
    ctx.fillText(breathWords(moment), cx, cy + maxR + 64);
    // One small dot per breath, filling as the cycles pass.
    const dots = 4;
    for (let i = 0; i < dots; i += 1) {
      ctx.beginPath();
      ctx.arc(cx + (i - (dots - 1) / 2) * 26, cy + maxR + 104, 4, 0, Math.PI * 2);
      ctx.fillStyle = css(pal.faintInk, i < moment.cycle ? 0.95 : 0.35);
      ctx.fill();
    }
  }

  function drawGoodnight(w, h, view) {
    const pal = view.pal;
    const cx = w / 2;
    const cy = h / 2;
    drawCrescent(ctx, cx, cy - 44, 30, css(pal.moon, 0.9), 0.9);
    ctx.textAlign = 'center';
    ctx.fillStyle = css(pal.ink, 0.95);
    ctx.font = `300 ${Math.round(Math.min(w, h) * 0.05)}px Georgia, serif`;
    ctx.fillText('good night', cx, cy + 30);
    ctx.font = `italic 300 ${Math.round(Math.min(w, h) * 0.022)}px Georgia, serif`;
    ctx.fillStyle = css(pal.faintInk, 0.9);
    ctx.fillText('the moons will keep the light until morning', cx, cy + 70);
  }

  function draw(view) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.pal = palette(view.dimming.nightfall);
    drawSky(w, h, view.pal, view);
    if (view.phase === PHASE_BREATHING) drawBreathing(w, h, view);
    else if (view.phase === PHASE_GOODNIGHT) drawGoodnight(w, h, view);
    else drawPuzzle(w, h, view);
    // A last soft vignette that deepens with the night.
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(4, 6, 18, 0)');
    vg.addColorStop(1, `rgba(4, 6, 18, ${0.18 + 0.3 * view.dimming.nightfall})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  return { draw };
}
