// JUNK ORBIT — sound: a tiny WebAudio synth. No audio files, no network:
// every effect is an oscillator or a noise buffer built at first use, and
// the ambient pad starts on the first player gesture. Everything is guarded
// so a browser without audio still plays the game silently.

let ctx = null;
let muted = false;
let padNodes = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (padNodes) padNodes.gain.gain.value = muted ? 0 : 0.05;
  return muted;
}

/** Call from a user gesture: unlocks audio and starts the ambient pad. */
export function unlockAudio() {
  const c = ac();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  if (padNodes) return;
  try {
    const gain = c.createGain();
    gain.gain.value = muted ? 0 : 0.05;
    gain.connect(c.destination);
    const osc1 = c.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 55;
    const osc2 = c.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 82.5;
    osc2.detune.value = 4;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc1.connect(gain);
    osc2.connect(gain);
    osc1.start();
    osc2.start();
    lfo.start();
    padNodes = { gain, osc1, osc2, lfo };
  } catch {
    padNodes = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Silent is fine.
  }
}

function noise(dur, vol, lowpass) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  } catch {
    // Silent is fine.
  }
}

/** Pickup blip: pitch climbs with the combo, so a hot streak sings higher. */
export function sfxPickup(combo) {
  const base = 520 * Math.pow(1.12, Math.min(combo, 8));
  tone(base, 0.12, 'sine', 0.16, base * 1.6);
  tone(base * 2, 0.08, 'triangle', 0.06);
}

/** Hull hit: a low thud plus filtered noise. */
export function sfxHit() {
  tone(140, 0.3, 'sawtooth', 0.2, 45);
  noise(0.35, 0.25, 900);
}

/** Magnet pulse: a quick rising zap. */
export function sfxPulse() {
  tone(180, 0.22, 'square', 0.08, 920);
}

/** Wave clear: a four-note fanfare. */
export function sfxWave() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 90);
  });
}

/** UI click. */
export function sfxClick() {
  tone(880, 0.06, 'sine', 0.1);
}
