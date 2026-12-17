// Petits sons synthétisés (WebAudio), désactivés par défaut.
let ctx = null;
let enabled = false;
export const setSound = (on) => { enabled = !!on; if (on) unlock(); };

function unlock() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

function tone(freq, start, dur, type = 'triangle', gain = 0.12) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

const SONGS = {
  xp:    [[784, 0, .18], [1047, .08, .25]],
  tap:   [[660, 0, .08]],
  level: [[523, 0, .3], [659, .12, .3], [784, .24, .3], [1047, .36, .6], [784, .36, .6, 'sine', .06]],
  coin:  [[1319, 0, .1, 'square', .05], [1760, .07, .25, 'square', .05]],
  soft:  [[440, 0, .4, 'sine', .08], [554, .15, .5, 'sine', .07]],
};

export function play(name) {
  if (!enabled) return;
  unlock();
  if (!ctx) return;
  for (const [f, s, d, type, g] of SONGS[name] || []) tone(f, s, d, type, g);
}
