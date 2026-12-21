import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXERCISES, STRENGTH_SESSIONS } from '../plan';

describe('rest periods (Dec 2026 plan)', () => {
  it('3 min on squats and RDLs, 2 min on pull-ups and overhead press, 90 s on the rest', () => {
    for (const k of ['backSquat', 'rdl']) expect(EXERCISES[k]).toMatchObject({ restSec: 180, restLabel: '3 min' });
    for (const k of ['pullup', 'ohp']) expect(EXERCISES[k]).toMatchObject({ restSec: 120, restLabel: '2 min' });
    for (const k of ['dbBench', 'cableRow', 'legCurl', 'dbSplitSquat', 'inclineDbPress', 'bulgarianSplitSquat', 'sliderLegCurl']) expect(EXERCISES[k].restSec).toBe(90);
  });
  it('pairs rest as set in the session', () => {
    expect(STRENGTH_SESSIONS.strengthA.blocks[1]).toEqual({ keys: ['dbBench', 'cableRow'], restSec: 90 });
    expect(STRENGTH_SESSIONS.strengthB.blocks[2]).toEqual({ keys: ['ohp', 'pullup'], restSec: 120 });
    expect(STRENGTH_SESSIONS.strengthC.blocks[1]).toEqual({ keys: ['pushup', 'pullupC'], restSec: 75 });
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
