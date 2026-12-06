/**
 * Rest-timer chime.
 *
 * iOS lets a web app do one of two things, not both:
 * - 'mix' (default): the page's audio session is "ambient". The chime plays over your music and
 *   never pauses it, but the silent switch mutes it.
 * - 'silent': the session is "playback" (Safari 16.4+; a silent <audio> play on older iOS). The chime
 *   sounds with the silent switch on, but iOS pauses other audio such as Spotify.
 *
 * iOS only lets audio start from a tap, so `unlockAudio()` runs on every set tick; the chime plays
 * later from the timer. Between chimes the audio context is suspended.
 */

export type ChimeMode = 'mix' | 'silent';
let mode: ChimeMode = 'mix';

export function setChimeMode(m: ChimeMode): void {
  mode = m;
  applySession();
}

export function getChimeMode(): ChimeMode {
  return mode;
}

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

let ctx: AudioContext | null = null;
let silentEl: HTMLAudioElement | null = null;
let suspendTimer: ReturnType<typeof setTimeout> | null = null;

/** 0.1 s of silence as a WAV data URI (8 kHz, 8-bit mono). */
function silentWav(): string {
  const samples = 800;
  const buf = new Uint8Array(44 + samples);
  const dv = new DataView(buf.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => (buf[o + i] = c.charCodeAt(0)));
  str(0, 'RIFF');
  dv.setUint32(4, 36 + samples, true);
  str(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true);
  dv.setUint32(28, 8000, true);
  dv.setUint16(32, 1, true);
  dv.setUint16(34, 8, true);
  str(36, 'data');
  dv.setUint32(40, samples, true);
  buf.fill(128, 44);
  let bin = '';
  buf.forEach((b) => (bin += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

function getCtx(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctx();
  } catch {
    ctx = null;
  }
  return ctx;
}

function applySession() {
  const nav = navigator as AudioSessionNav;
  try {
    if (nav.audioSession) nav.audioSession.type = mode === 'silent' ? 'playback' : 'ambient';
  } catch {
    /* not supported */
  }
}

/** Call from a tap (set ticked, routine started). Prepares audio so a later chime can play. */
export function unlockAudio(): void {
  const nav = navigator as AudioSessionNav;
  applySession();
  // Older iOS without audioSession: a media-element play moves the page to the playback category
  // (rings on silent, but pauses music), so only do it in 'silent' mode.
  if (mode === 'silent' && !nav.audioSession) {
    // Older iOS: one silent media-element play switches the page to the playback category.
    try {
      silentEl ??= Object.assign(new Audio(silentWav()), { playsInline: true });
      void silentEl.play().catch(() => {});
    } catch {
      /* ignore */
    }
  }
  const c = getCtx();
  if (c && c.state !== 'running') {
    void c.resume().then(() => scheduleSuspend(300)).catch(() => {});
  }
}

function scheduleSuspend(ms: number) {
  if (suspendTimer) clearTimeout(suspendTimer);
  suspendTimer = setTimeout(() => {
    if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => {});
  }, ms);
}

/** A soft two-note bell, played twice: clearly audible in a gym without being harsh. */
export async function playChime(): Promise<void> {
  const c = getCtx();
  if (!c) return;
  try {
    if (c.state !== 'running') await c.resume();
  } catch {
    return;
  }
  const start = c.currentTime + 0.05;
  const notes: [number, number][] = [
    [0, 880],
    [0.18, 1318.5],
    [0.7, 880],
    [0.88, 1318.5],
  ];
  for (const [t, freq] of notes) {
    for (const [mult, vol] of [
      [1, 0.35],
      [2, 0.08],
    ] as const) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0.0001, start + t);
      g.gain.exponentialRampToValueAtTime(vol, start + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + t + 0.9);
      o.connect(g).connect(c.destination);
      o.start(start + t);
      o.stop(start + t + 0.95);
    }
  }
  navigator.vibrate?.([200, 100, 200]);
  scheduleSuspend(2200);
}
