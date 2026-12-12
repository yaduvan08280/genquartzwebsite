// Game sounds, all synthesised (no audio files). Everything runs through a compressor so it can be
// loud without clipping, with an open-air reverb so shots and thunder ring out.
let ctx = null, master = null, verb = null, noiseBuf = null;
let on = localStorage.getItem('gq.sound') !== 'off';

export const soundOn = () => on;
export function setSound(v) { on = v; localStorage.setItem('gq.sound', v ? 'on' : 'off'); if (v) unlock(); }

export function unlock() {
  if (!on) return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.18;
      master = ctx.createGain(); master.gain.value = 1.3;
      master.connect(comp).connect(ctx.destination);
      // white noise, reused by every sound
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // open ground: a long, thin tail with a couple of distinct slap-backs off far walls
      const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const x = ir.getChannelData(c);
        for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4.2) * 0.8;
        for (const [at, g] of [[0.14 + c * 0.013, 0.6], [0.31 + c * 0.02, 0.34], [0.52, 0.18]]) {
          const s = Math.floor(at * ctx.sampleRate);
          for (let i = 0; i < 900; i++) x[s + i] += (Math.random() * 2 - 1) * g * (1 - i / 900);
        }
      }
      verb = ctx.createConvolver(); verb.buffer = ir;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
      const wet = ctx.createGain(); wet.gain.value = 0.4;
      verb.connect(lp).connect(wet).connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}
const ready = () => on && ctx && ctx.state === 'running';

// a pitched body that falls (or rises) from f0 to f1
function tone(f0, f1, dur, gain, { type = 'sine', at = 0, send = 0.2 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(master);
  if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
  o.start(t); o.stop(t + dur + 0.02);
}
// a burst of filtered noise; the filter can sweep from f0 to f1
function burst(dur, gain, { type = 'bandpass', f0 = 2000, f1 = f0, q = 0.8, at = 0, send = 0.3, attack = 0.001 } = {}) {
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f).connect(g); g.connect(master);
  if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
  src.start(t, Math.random() * 1.2, dur + 0.05);
}
// small metal part moving: a tight, high tick
const tick = (at, gain = 0.4, f = 4200) => burst(0.018, gain, { f0: f, q: 7, at, send: 0.15 });

/** Knife point on stone: a bright ring of steel and a scrape, no thud. */
export function clink() {
  if (!ready()) return;
  const p = 0.9 + Math.random() * 0.3;
  burst(0.014, 0.7, { type: 'highpass', f0: 5200, send: 0.3 });
  [3150, 4720, 6380].forEach((f, i) => tone(f * p, f * p * 0.995, 0.22 - i * 0.05, 0.16 - i * 0.04, { type: 'sine', send: 0.5 }));
  burst(0.07, 0.25, { type: 'bandpass', f0: 6500, f1: 3800, q: 2.5, at: 0.012, send: 0.3 });
}
/** The blade giving up: a sharp crack and the broken end ringing as it flies off. */
export function snap() {
  if (!ready()) return;
  burst(0.03, 1.2, { type: 'highpass', f0: 2600, send: 0.5 });
  tone(2400, 2380, 0.6, 0.3, { type: 'sine', send: 0.8 });
  tone(3720, 3690, 0.45, 0.18, { type: 'sine', send: 0.8 });
  tone(180, 70, 0.12, 0.6);
  [0.28, 0.4, 0.47].forEach((at, i) => tone(5200 + i * 700, 5100, 0.07, 0.1, { at, send: 0.6 })); // the piece skittering away
}

/** Pistol outdoors: the crack, the punch in the chest, the slide cycling, the report rolling back, brass on the ground. */
export function shot() {
  if (!ready()) return;
  burst(0.014, 1.7, { type: 'highpass', f0: 2400, send: 0.55 });                         // muzzle crack
  burst(0.1, 1.25, { type: 'bandpass', f0: 950, f1: 260, q: 0.5, send: 0.7 });           // body of the blast
  tone(220, 52, 0.12, 1.1, { send: 0.45 });                                               // low punch
  tone(1250, 600, 0.02, 0.5, { type: 'square', send: 0.2 });
  tick(0.05, 0.4, 4600); tick(0.092, 0.32, 3700);                                         // slide back, slide home
  burst(1.0, 0.34, { type: 'lowpass', f0: 1900, f1: 380, at: 0.025, send: 1.1, attack: 0.02 }); // report rolling away
  burst(0.12, 0.3, { type: 'lowpass', f0: 800, f1: 240, at: 0.15, send: 0.5 });           // first echo off a wall
  const c = 0.4 + Math.random() * 0.12;                                                   // spent case bouncing
  [0, 0.07, 0.12].forEach((d, i) => tone(5400 + Math.random() * 1500, 5000, 0.05, 0.07 - i * 0.018, { at: c + d, send: 0.4 }));
}
/** Magazine out, magazine in, slide racked. */
export function reload() {
  if (!ready()) return;
  tick(0, 0.5, 2600); burst(0.06, 0.35, { type: 'bandpass', f0: 1400, f1: 700, q: 1.5, at: 0.02, send: 0.2 });   // mag release
  burst(0.05, 0.6, { type: 'bandpass', f0: 1800, q: 2, at: 0.82, send: 0.2 }); tick(0.85, 0.6, 3000); tone(160, 90, 0.06, 0.45, { at: 0.83 }); // mag seated
  burst(0.09, 0.4, { type: 'bandpass', f0: 2600, f1: 1500, q: 1.4, at: 1.3, send: 0.2 }); tick(1.42, 0.75, 3400); tone(190, 80, 0.07, 0.5, { at: 1.42 }); // rack
}
/** Trigger on an empty or busy weapon. */
export function dry() { if (!ready()) return; tick(0, 0.45, 2900); tick(0.04, 0.2, 5200); }

/** Thunderbolt: the tearing crack overhead, then a long rolling rumble. */
export function thunder() {
  if (!ready()) return;
  burst(0.09, 1.4, { type: 'highpass', f0: 2600, f1: 700, send: 0.6 });
  burst(0.3, 1.0, { type: 'bandpass', f0: 900, f1: 180, q: 0.5, at: 0.02, send: 0.7 });
  tone(95, 28, 0.7, 0.95, { at: 0.03, send: 0.5 });
  for (let i = 0; i < 4; i++) burst(0.5, 0.5 - i * 0.1, { type: 'lowpass', f0: 320 - i * 40, f1: 70, at: 0.18 + i * 0.22, send: 0.8, attack: 0.05 });
  for (let i = 0; i < 5; i++) burst(0.02, 0.5, { type: 'highpass', f0: 5000, at: Math.random() * 0.12, send: 0.2 }); // electric crackle
}
/** Three seconds of charge building back up. */
export function recharge() {
  if (!ready()) return;
  tone(55, 210, 2.8, 0.16, { type: 'sawtooth', send: 0.3 });
  tone(110, 420, 2.8, 0.07, { type: 'sine', send: 0.3 });
  for (let i = 0; i < 9; i++) burst(0.02, 0.18 + i * 0.02, { type: 'highpass', f0: 5200, at: 0.2 + i * 0.3 + Math.random() * 0.1, send: 0.2 });
  tone(880, 1760, 0.18, 0.2, { type: 'triangle', at: 2.82, send: 0.6 });
}

/** Ketchup: a wet squeeze and a fat splat. */
export function squirt() {
  if (!ready()) return;
  burst(0.2, 0.75, { type: 'bandpass', f0: 520 + Math.random() * 200, f1: 1500, q: 3.5, send: 0.1, attack: 0.02 });
  burst(0.09, 0.5, { type: 'bandpass', f0: 2200, f1: 800, q: 1.5, at: 0.05, send: 0.1 });
  burst(0.14, 0.9, { type: 'lowpass', f0: 520, f1: 130, at: 0.13, send: 0.2 });
  tone(210, 70, 0.12, 0.55, { at: 0.13, send: 0.1 });
}
/** The last of the bottle: air, splutter, nothing. */
export function sputter() {
  if (!ready()) return;
  for (let i = 0; i < 5; i++) burst(0.05, 0.5 - i * 0.07, { type: 'bandpass', f0: 700 + Math.random() * 900, q: 4, at: i * 0.08 + Math.random() * 0.02, send: 0.1 });
  burst(0.3, 0.25, { type: 'highpass', f0: 3000, at: 0.1, send: 0.1, attack: 0.05 });
  tone(140, 90, 0.1, 0.4, { at: 0.75 }); // empty bottle dropped
}

/** Cloth on polished stone: squeaks, then a clean sparkle. */
export function wipe() {
  if (!ready()) return;
  for (let i = 0; i < 3; i++) {
    burst(0.26, 0.3, { type: 'bandpass', f0: 1500, f1: 4200, q: 1.2, at: i * 0.36, send: 0.2, attack: 0.05 });
    tone(880 + i * 120, 1500 + i * 150, 0.14, 0.09, { type: 'sine', at: 0.1 + i * 0.36, send: 0.3 });
  }
  [2093, 2637, 3136, 4186].forEach((f, i) => tone(f, f, 0.5, 0.11, { type: 'triangle', at: 1.15 + i * 0.07, send: 0.8 }));
}

/** A new slab swings in: short and low so it does not nag every 20 hits. */
export function swap() {
  if (!ready()) return;
  burst(0.22, 0.2, { type: 'bandpass', f0: 500, f1: 2400, q: 0.8, send: 0.3, attack: 0.08 });
  tone(392, 784, 0.16, 0.12, { type: 'triangle', at: 0.16, send: 0.5 });
}

/** The end: one huge blow, the slab giving way, and debris raining down. */
export function shatter() {
  if (!ready()) return;
  tone(140, 26, 1.1, 1.3, { send: 0.6 });
  burst(0.12, 1.4, { type: 'highpass', f0: 1800, f1: 600, send: 0.7 });
  burst(1.5, 0.9, { type: 'bandpass', f0: 3000, f1: 300, q: 0.4, at: 0.02, send: 0.8 });
  for (let i = 0; i < 26; i++) { // falling pieces
    const at = 0.15 + Math.random() * 1.6;
    burst(0.05, 0.25 + Math.random() * 0.3, { type: 'bandpass', f0: 1800 + Math.random() * 4200, q: 4, at, send: 0.5 });
    if (i % 3 === 0) tone(300 + Math.random() * 500, 120, 0.09, 0.25, { at, send: 0.4 });
  }
}

/** Blowtorch: a hard jet of burning gas. */
export function roar() {
  if (!ready()) return;
  burst(0.42, 0.7, { type: 'bandpass', f0: 900, f1: 1500, q: 0.6, send: 0.2, attack: 0.03 });
  burst(0.42, 0.42, { type: 'highpass', f0: 4200, send: 0.15, attack: 0.02 });
  tone(72, 60, 0.4, 0.35, { type: 'sawtooth', send: 0.1 });
}
/** The gas running out. */
export function hiss() {
  if (!ready()) return;
  burst(0.9, 0.4, { type: 'highpass', f0: 5200, f1: 2200, send: 0.15, attack: 0.02 });
  for (let i = 0; i < 3; i++) burst(0.04, 0.3, { type: 'bandpass', f0: 1800, q: 3, at: 0.5 + i * 0.12, send: 0.1 });
  tick(0.98, 0.5, 2400);
}
/** Grenade: a flat crack, a huge low boom, the blast rolling away and bits coming down. */
export function boom() {
  if (!ready()) return;
  burst(0.02, 1.8, { type: 'highpass', f0: 1800, send: 0.6 });
  tone(120, 22, 1.2, 1.5, { send: 0.6 });
  burst(0.5, 1.3, { type: 'lowpass', f0: 700, f1: 90, send: 0.9, attack: 0.005 });
  burst(1.6, 0.5, { type: 'lowpass', f0: 1400, f1: 200, at: 0.05, send: 1.1, attack: 0.04 });
  for (let i = 0; i < 8; i++) burst(0.04, 0.2, { type: 'bandpass', f0: 2000 + Math.random() * 3000, q: 4, at: 0.3 + Math.random() * 0.9, send: 0.5 });
}
/** A new weapon unlocked: four rising notes. */
export function chime() {
  if (!ready()) return;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.34, 0.16, { type: 'triangle', at: i * 0.09, send: 0.7 }));
}
/** Turning the weapon wheel. */
export function pick() {
  if (!ready()) return;
  tick(0, 0.4, 3300);
  tone(240, 180, 0.05, 0.22);
}

/** Sword: the blade tearing through the air, then a heavy cleaving blow that rings on. */
export function cleave() {
  if (!ready()) return;
  const p = 0.92 + Math.random() * 0.16;
  burst(0.13, 0.75, { type: 'bandpass', f0: 5200, f1: 700, q: 1.1, send: 0.35, attack: 0.012 });      // the swing
  burst(0.03, 1.5, { type: 'highpass', f0: 2200, at: 0.1, send: 0.6 });                                // the edge biting
  tone(150, 42, 0.34, 1.35, { at: 0.1, send: 0.55 });                                                  // the weight behind it
  burst(0.09, 1.0, { type: 'lowpass', f0: 1100, f1: 220, at: 0.1, send: 0.6 });
  [523, 832, 1318, 2112, 3170].forEach((f, i) => tone(f * p, f * p * 0.994, 0.95 - i * 0.13, 0.22 - i * 0.035, { at: 0.105, send: 0.85 })); // the steel ringing
  burst(0.5, 0.2, { type: 'bandpass', f0: 6200, f1: 3000, q: 3, at: 0.12, send: 0.9, attack: 0.02 });  // its shimmer dying away
}
/** Power glove: a rising whine, then the blast leaving the palm. */
export function blast() {
  if (!ready()) return;
  tone(420, 1500, 0.07, 0.25, { type: 'sawtooth', send: 0.3 });
  burst(0.16, 1.0, { type: 'bandpass', f0: 2400, f1: 500, q: 0.7, at: 0.06, send: 0.6 });
  tone(260, 70, 0.2, 0.9, { at: 0.06, send: 0.5 });
  tone(1900, 700, 0.22, 0.2, { type: 'square', at: 0.06, send: 0.5 });
}
/** The glove's power cell running down, then charging again. */
export function drain() {
  if (!ready()) return;
  tone(700, 70, 0.5, 0.3, { type: 'sawtooth', send: 0.3 });
  tone(90, 520, 1.3, 0.14, { type: 'sawtooth', at: 0.6, send: 0.3 });
  tone(880, 1320, 0.14, 0.18, { type: 'triangle', at: 1.86, send: 0.6 });
}
/** Rocket leaving the tube: the kick, then the motor tearing away. */
export function launch() {
  if (!ready()) return;
  tone(180, 50, 0.16, 1.0, { send: 0.4 });
  burst(0.05, 1.1, { type: 'lowpass', f0: 1200, f1: 300, send: 0.5 });
  burst(0.32, 0.8, { type: 'bandpass', f0: 600, f1: 3200, q: 0.6, at: 0.02, send: 0.6, attack: 0.02 });
}
