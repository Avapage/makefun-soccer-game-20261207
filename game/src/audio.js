// audio.js - every sound is synthesized with WebAudio, so the game ships no
// audio files and loads nothing over the network.
let ctx = null;
let muted = false;
let crowdGain = null;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;
    crowdGain.connect(ctx.destination);
    startCrowdBed();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = audioCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.035;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = audioCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  } catch { /* sound is decoration; a failure never stops the game */ }
}

function noiseBurst(dur, vol, filterFreq) {
  if (muted) return;
  const c = audioCtx();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq || 900;
    f.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = vol || 0.25;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch { /* decoration only */ }
}

// A low crowd murmur that swells after a goal and fades back.
function startCrowdBed() {
  if (!ctx || !crowdGain) return;
  try {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(f).connect(g).connect(crowdGain);
    src.start();
    crowdGain.gain.value = 0.035;
  } catch { /* decoration only */ }
}

export function playKick(power) {
  noiseBurst(0.09, 0.12 + power * 0.2, 300);
  tone(140, 0.08, 'triangle', 0.12, 70);
}

export function playPass() {
  noiseBurst(0.06, 0.1, 500);
}

export function playWhistle(blasts) {
  const n = blasts || 1;
  for (let i = 0; i < n; i++) {
    setTimeout(() => tone(2350, 0.28, 'square', 0.06), i * 320);
  }
}

export function playGoalCheer() {
  noiseBurst(1.6, 0.5, 1100);
  noiseBurst(1.2, 0.3, 700);
  tone(523, 0.5, 'sawtooth', 0.05, 784);
  tone(659, 0.5, 'sawtooth', 0.05, 988);
  if (crowdGain && !muted) {
    crowdGain.gain.setValueAtTime(0.16, ctx.currentTime);
    crowdGain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 4);
  }
}

export function playTackle() {
  noiseBurst(0.12, 0.16, 220);
}
