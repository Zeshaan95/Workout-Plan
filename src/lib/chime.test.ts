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

  it('switches the audio session to playback so it sounds in silent mode', async () => {
    const { FakeCtx } = fakeAudio();
    const nav = { audioSession: { type: 'auto' }, vibrate: vi.fn() };
    vi.stubGlobal('navigator', nav);
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    const { unlockAudio } = await import('./chime');
    unlockAudio();
    expect(nav.audioSession.type).toBe('playback');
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
