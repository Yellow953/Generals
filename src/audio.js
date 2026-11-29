import { clamp } from './defs.js';
import { cam } from './scene.js';
import { G } from './state.js';

/* ---------------- audio ---------------- */
let AC = null, noiseBuf = null;
const lastS = {};
function initAudio() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const len = AC.sampleRate * 1.2;
    noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) {
    AC = null;
  }
}
function sfx(kind, x, z) {
  if (G.muted || !AC) return;
  const now = AC.currentTime;
  const gap = { rifle: 0.05, cannon: 0.06, pop: 0.05, boom: 0.08, missile: 0.08 }[kind] || 0;
  if (lastS[kind] && now - lastS[kind] < gap) return;
  lastS[kind] = now;
  let vol = 1;
  if (x !== undefined) {
    vol = clamp(1 - Math.hypot(x - cam.x, z - cam.z) / (cam.h * 1.6), 0.08, 1);
  }
  const out = AC.createGain();
  out.connect(AC.destination);
  const noise = (dur, type, freq, g) => {
    const s = AC.createBufferSource();
    s.buffer = noiseBuf;
    const f = AC.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const gg = AC.createGain();
    gg.gain.setValueAtTime(g * vol, now);
    gg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    s.connect(f);
    f.connect(gg);
    gg.connect(out);
    s.start(now);
    s.stop(now + dur);
  };
  const tone = (f0, f1, dur, g, type) => {
    const o = AC.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f1, now + dur);
    const gg = AC.createGain();
    gg.gain.setValueAtTime(g * vol, now);
    gg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(gg);
    gg.connect(out);
    o.start(now);
    o.stop(now + dur);
  };
  if (kind === 'rifle') noise(0.06, 'bandpass', 2400, 0.12);
  else if (kind === 'cannon') {
    noise(0.25, 'lowpass', 900, 0.35);
    tone(140, 50, 0.25, 0.3);
  } else if (kind === 'pop') noise(0.35, 'lowpass', 700, 0.35);
  else if (kind === 'boom') {
    noise(1.1, 'lowpass', 380, 0.8);
    tone(80, 30, 0.8, 0.5);
  } else if (kind === 'click') tone(1100, 700, 0.05, 0.08, 'square');
  else if (kind === 'err') tone(220, 160, 0.15, 0.12, 'square');
  else if (kind === 'jet') noise(2.2, 'bandpass', 600, 0.25);
  else if (kind === 'build') tone(500, 900, 0.12, 0.08, 'triangle');
  else if (kind === 'missile') {
    noise(0.35, 'bandpass', 1500, 0.18);
    tone(300, 900, 0.3, 0.05, 'sawtooth');
  }
}
/* Voice lines: pre-rendered clips (assets/audio/voice/<slug>.mp3, made by tools/make-voices.py).
   say('Unit ready') plays unit-ready.mp3. The single-file build supplies window.__VOICE_B64 instead.
   If a clip is missing, falls back to the browser's speechSynthesis. */
const said = {},
  voiceCache = {},
  VOICE_URGENT = new Set(['Our base is under attack']); // may interrupt a line that is still playing
let voiceNow = null;
const voiceSlug = t => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const voiceClip = t => voiceClipSlug(voiceSlug(t));
function voiceClipSlug(k) {
  if (k in voiceCache) return voiceCache[k];
  const b64 = window.__VOICE_B64 && window.__VOICE_B64[k],
    src = window.__VOICE_B64 ? b64 && 'data:audio/mpeg;base64,' + b64 : 'assets/audio/voice/' + k + '.mp3';
  let a = null;
  if (src) {
    a = new Audio(src);
    a.preload = 'auto';
    a.volume = 0.85;
    a.onerror = () => (voiceCache[k] = null); // missing file → use speechSynthesis next time
  }
  return (voiceCache[k] = a);
}
function say(t) {
  if (G.muted) return;
  const n = performance.now();
  if (said[t] && n - said[t] < 7000) return;
  said[t] = n;
  try {
    const busy = (voiceNow && !voiceNow.paused && !voiceNow.ended) || speechSynthesis.speaking;
    if (busy) {
      if (!VOICE_URGENT.has(t)) return;
      if (voiceNow) voiceNow.pause();
      speechSynthesis.cancel();
    }
    const clip = voiceClip(t);
    if (clip) {
      clip.currentTime = 0;
      voiceNow = clip;
      clip.play().catch(() => {});
      return;
    }
    const u = new SpeechSynthesisUtterance(t);
    u.rate = 1.05;
    u.pitch = 0.6;
    u.volume = 0.7;
    speechSynthesis.speak(u);
  } catch (e) {}
}

export { initAudio, say, sfx, voiceClipSlug };
