// Tumbleworks sounds: every effect is synthesised with WebAudio, so the
// game ships no audio files at all. Created lazily on the first gesture,
// because browsers will not let a page make sound before one.
let context = null;
let master = null;
let muted = false;
let lastThudAt = 0;

/** The audio context, made on demand; null where audio is unavailable. */
function audioContext() {
  if (typeof window === 'undefined') return null;
  if (context) return context;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(context.destination);
  return context;
}

/** Unlock audio from a user gesture (a click or a key press). */
export function unlockAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

/** Mute or unmute everything; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

/** A short filtered noise burst plus a low sine: a wooden thud. */
function thudSound(volume) {
  const ctx = audioContext();
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  if (now - lastThudAt < 0.05) return;
  lastThudAt = now;
  const duration = 0.12;
  const noise = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320 + volume * 500;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.35 * volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  noise.connect(filter).connect(gain).connect(master);
  noise.start(now);
  noise.stop(now + duration);
  const tone = ctx.createOscillator();
  tone.type = 'sine';
  tone.frequency.setValueAtTime(110 + volume * 60, now);
  tone.frequency.exponentialRampToValueAtTime(55, now + duration);
  const toneGain = ctx.createGain();
  toneGain.gain.setValueAtTime(0.25 * volume, now);
  toneGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  tone.connect(toneGain).connect(master);
  tone.start(now);
  tone.stop(now + duration);
}

/** A bright rising blip for picking up a star. */
function starSound() {
  const ctx = audioContext();
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(880, now);
  tone.frequency.exponentialRampToValueAtTime(1760, now + 0.18);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  tone.connect(gain).connect(master);
  tone.start(now);
  tone.stop(now + 0.25);
}

/** A little arpeggio for reaching the goal. */
function winSound() {
  const ctx = audioContext();
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((frequency, index) => {
    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    const gain = ctx.createGain();
    const start = now + index * 0.11;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
    tone.connect(gain).connect(master);
    tone.start(start);
    tone.stop(start + 0.45);
  });
}

/** A soft click for toolbar buttons. */
function clickSound() {
  const ctx = audioContext();
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  const tone = ctx.createOscillator();
  tone.type = 'square';
  tone.frequency.value = 660;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  tone.connect(gain).connect(master);
  tone.start(now);
  tone.stop(now + 0.07);
}

/** The sound board the world and the input layer call. */
export const sounds = {
  thud: thudSound,
  star: starSound,
  win: winSound,
  click: clickSound,
};
