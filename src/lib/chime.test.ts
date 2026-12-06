import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXERCISES, STRENGTH_SESSIONS } from '../plan';

describe('rest periods', () => {
  it('compound lifts and Strength B pull-ups rest 3–5 min (timer defaults to 4)', () => {
    for (const k of ['backSquat', 'rdl', 'dbBench', 'ohp', 'pullup']) {
      expect(EXERCISES[k]).toMatchObject({ restSec: 240, restLabel: '3–5 min' });
    }
  });
  it('accessories and the garage supersets are unchanged', () => {
    for (const k of ['dbSplitSquat', 'legCurl', 'cableRow', 'dip', 'pullupC', 'pushup']) expect(EXERCISES[k].restSec).toBe(75);
    expect(STRENGTH_SESSIONS.strengthC.supersetRestSec).toBe(75);
  });
});

describe('chime', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  function fakeAudio() {
    const started: number[] = [];
    class FakeCtx {
      state = 'suspended';
      currentTime = 0;
      destination = {};
      resume = vi.fn(async () => void (this.state = 'running'));
      suspend = vi.fn(async () => void (this.state = 'suspended'));
      createOscillator() {
        return { type: '', frequency: { value: 0 }, connect: (n: unknown) => n, start: (t: number) => started.push(t), stop: () => {} };
      }
      createGain() {
        const g = { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: (n: unknown) => n };
        return g;
      }
    }
    return { FakeCtx, started };
  }

  it('by default mixes with music: ambient session, no media element (so Spotify keeps playing)', async () => {
    const { FakeCtx } = fakeAudio();
    const nav = { audioSession: { type: 'auto' } };
    const AudioEl = vi.fn(() => ({ play: vi.fn(async () => {}) }));
    vi.stubGlobal('navigator', nav);
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    vi.stubGlobal('Audio', AudioEl);
    const { unlockAudio, getChimeMode } = await import('./chime');
    expect(getChimeMode()).toBe('mix');
    unlockAudio();
    expect(nav.audioSession.type).toBe('ambient');
    expect(AudioEl).not.toHaveBeenCalled();
  });

  it('older iOS without audioSession never plays a media element in mix mode', async () => {
    const { FakeCtx } = fakeAudio();
    const AudioEl = vi.fn(() => ({ play: vi.fn(async () => {}) }));
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    vi.stubGlobal('Audio', AudioEl);
    const { unlockAudio } = await import('./chime');
    unlockAudio();
    expect(AudioEl).not.toHaveBeenCalled();
  });

  it('"ring on silent" uses the playback session (and the media-element fallback on older iOS)', async () => {
    const { FakeCtx } = fakeAudio();
    const nav = { audioSession: { type: 'auto' } };
    vi.stubGlobal('navigator', nav);
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    const chime = await import('./chime');
    chime.setChimeMode('silent');
    chime.unlockAudio();
    expect(nav.audioSession.type).toBe('playback');
    chime.setChimeMode('mix');
    expect(nav.audioSession.type).toBe('ambient');
  });

  it('resumes the context and plays a two-note bell twice', async () => {
    const { FakeCtx, started } = fakeAudio();
    vi.stubGlobal('navigator', { audioSession: { type: 'auto' } });
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    const { playChime } = await import('./chime');
    await playChime();
    // 4 notes × (fundamental + overtone)
    expect(started).toHaveLength(8);
  });
});
