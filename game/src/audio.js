// A soft ambient drone made from plain WebAudio oscillators — no audio files,
// nothing loaded. It begins only after the player's first touch (browsers ask
// for that gesture), and it quiets as the session dims: the gain sinks, the
// tone darkens through a low-pass filter, and the slow swell stretches out.

const START_GAIN = 0.055;

export function createAmbient() {
  let ctx = null;
  let master = null;
  let filter = null;
  let swell = null;
  let swellGain = null;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch {
      ctx = null;
      return;
    }
    master = ctx.createGain();
    master.gain.value = 0;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    filter.Q.value = 0.4;
    filter.connect(master);
    master.connect(ctx.destination);

    // A low root and its fifth, detuned a breath apart, through soft gains.
    const voices = [
      { freq: 110.0, gain: 0.5, type: 'sine' },
      { freq: 164.81, gain: 0.28, type: 'sine' },
      { freq: 220.0, gain: 0.12, type: 'triangle' },
    ];
    for (const voice of voices) {
      const osc = ctx.createOscillator();
      osc.type = voice.type;
      osc.frequency.value = voice.freq;
      const g = ctx.createGain();
      g.gain.value = voice.gain;
      osc.connect(g);
      g.connect(filter);
      osc.start();
    }

    // A very slow swell, like distant breathing, riding on the whole drone.
    swell = ctx.createOscillator();
    swell.type = 'sine';
    swell.frequency.value = 0.09;
    swellGain = ctx.createGain();
    swellGain.gain.value = START_GAIN * 0.35;
    swell.connect(swellGain);
    swellGain.connect(master.gain);
    swell.start();

    master.gain.setTargetAtTime(START_GAIN, ctx.currentTime, 2.5);
  }

  /** Follow the dimming: quieter, darker, slower as `nightfall` goes 0..1. */
  function setNightfall(nightfall) {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const level = START_GAIN * (1 - 0.8 * nightfall);
    master.gain.setTargetAtTime(Math.max(0.004, level), t, 1.5);
    filter.frequency.setTargetAtTime(640 - 380 * nightfall, t, 1.5);
    if (swell) swell.frequency.setTargetAtTime(0.09 - 0.04 * nightfall, t, 1.5);
  }

  /** Fade everything away at the goodnight screen. */
  function hush() {
    if (!ctx || !master) return;
    master.gain.setTargetAtTime(0.0001, ctx.currentTime, 2.0);
  }

  return { start, setNightfall, hush, get started() { return started; } };
}
