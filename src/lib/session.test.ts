import { describe, expect, it } from 'vitest';
import { EXERCISES, STRENGTH_SESSIONS, type Muscle } from '../plan';
import { aimFromTest, blockSteps, buildStrengthLog, logBlocks, missedStrengthC, prescription, sessionExerciseKeys } from './session';
import type { WorkoutLog } from './workouts';

describe('session templates (Dec 2026 plan)', () => {
  it('Full body A: squat, bench + row pair, leg curl, pull-ups', () => {
    expect(sessionExerciseKeys('strengthA', '2026-12-26')).toEqual(['backSquat', 'dbBench', 'cableRow', 'legCurl', 'pullup']);
  });
  it('Full body B: pull-up test first on test days only, then RDL, OHP + pull-up pair, split squats, incline press', () => {
    expect(sessionExerciseKeys('strengthB', '2026-12-27')[0]).toBe('pullupTest');
    expect(sessionExerciseKeys('strengthB', '2027-01-03')).toEqual(['rdl', 'ohp', 'pullup', 'dbSplitSquat', 'inclineDbPress']);
  });
  it('garage bonus: Bulgarian split squats, push-up + pull-up pair, towel-slide leg curls', () => {
    expect(sessionExerciseKeys('strengthC', '2026-12-29')).toEqual(['bulgarianSplitSquat', 'pushup', 'pullupC', 'sliderLegCurl']);
  });
  it('no session uses a retired exercise', () => {
    for (const s of Object.values(STRENGTH_SESSIONS)) for (const b of s.blocks) for (const k of b.keys) expect(EXERCISES[k].retired).toBeFalsy();
  });
});

describe('training frequency and volume (ACSM 2026: each muscle at least twice a week, about 10 sets for growth)', () => {
  const muscles: Muscle[] = ['quads', 'hamstrings', 'glutes', 'chest', 'back', 'shoulders'];
  const days = (sessions: ('strengthA' | 'strengthB' | 'strengthC')[], m: Muscle) =>
    sessions.filter((s) => sessionExerciseKeys(s, '2027-01-03').some((k) => EXERCISES[k].muscles?.includes(m))).length;
  const mainSets = (sessions: ('strengthA' | 'strengthB' | 'strengthC')[], m: Muscle) =>
    sessions.flatMap((s) => sessionExerciseKeys(s, '2027-01-03')).filter((k) => EXERCISES[k].muscles?.[0] === m).reduce((n, k) => n + EXERCISES[k].sets, 0);

  it('the weekend alone trains every major muscle at least twice', () => {
    for (const m of muscles) expect(days(['strengthA', 'strengthB'], m), m).toBeGreaterThanOrEqual(2);
  });
  it('with the garage bonus, legs, chest and back get about 8–12 sets a week', () => {
    const all = ['strengthA', 'strengthB', 'strengthC'] as const;
    expect(mainSets([...all], 'quads')).toBe(9);
    expect(mainSets([...all], 'hamstrings')).toBe(9);
    expect(mainSets([...all], 'chest')).toBe(8);
    expect(mainSets([...all], 'back')).toBe(12);
  });
});

describe('blocks', () => {
  it('pairs alternate A/B with the pair rest', () => {
    const log = buildStrengthLog('strengthA', '2026-12-26', 'football', []);
    const blocks = logBlocks(log);
    expect(blocks.map((b) => b.entries.map((i) => log.entries[i].defKey))).toEqual([['backSquat'], ['dbBench', 'cableRow'], ['legCurl'], ['pullup']]);
    expect(blocks.map((b) => b.restSec)).toEqual([180, 90, 90, 120]);
    const steps = blockSteps(log, blocks[1]).map((s) => `${s.set + 1}${s.side}:${log.entries[s.entryIndex].defKey}`);
    expect(steps).toEqual(['1A:dbBench', '1B:cableRow', '2A:dbBench', '2B:cableRow', '3A:dbBench', '3B:cableRow']);
  });
  it('Full body B pairs overhead press with pull-ups at 2 min rest', () => {
    const log = buildStrengthLog('strengthB', '2027-01-03', 'football', []);
    const pair = logBlocks(log).find((b) => b.entries.length === 2)!;
    expect(pair.entries.map((i) => log.entries[i].defKey)).toEqual(['ohp', 'pullup']);
    expect(pair.restSec).toBe(120);
  });
  it('older logs from the previous plan still show every exercise, one block each', () => {
    const old: WorkoutLog = {
      date: '2026-11-14', session: 'strengthA', status: 'complete',
      entries: [
        { exerciseId: 'backSquat', defKey: 'backSquat', sets: [{ weightKg: 80, reps: 6 }] },
        { exerciseId: 'hangingLegRaise', defKey: 'hangingLegRaiseA', sets: [{ reps: 10 }] },
      ],
    };
    expect(logBlocks(old).map((b) => b.entries)).toEqual([[0], [1]]);
  });
});

describe('prescriptions', () => {
  it('pre-fills last weight, adding 2.5 kg when every set hit the top of the range', () => {
    const prev: WorkoutLog[] = [
      { date: '2026-12-19', session: 'strengthA', status: 'complete', entries: [
        { exerciseId: 'backSquat', sets: [8, 8, 8].map((r) => ({ weightKg: 80, reps: r })) },
        { exerciseId: 'dbBench', sets: [10, 9, 9].map((r) => ({ weightKg: 26, reps: r })) },
      ] },
    ];
    const log = buildStrengthLog('strengthA', '2026-12-26', 'football', prev);
    expect(log.entries[0].sets.map((s) => s.weightKg)).toEqual([82.5, 82.5, 82.5]);
    expect(log.entries[1].sets[0].weightKg).toBe(26);
  });
  it('pull-ups: 3 × 4–8, first aim is tested max − 2 (previous best 7 → 5)', () => {
    const p = prescription(EXERCISES.pullup, '2026-12-26', 'football', []);
    expect(p.text).toBe('3 × 4–8');
    expect(p.aim).toBe(5);
  });
  it('after a same-day test, working pull-ups aim for max − 2 within 4–8', () => {
    expect(aimFromTest(EXERCISES.pullup, 9)).toBe(7);
    expect(aimFromTest(EXERCISES.pullup, 5)).toBe(4);
    expect(aimFromTest(EXERCISES.pullup, 14)).toBe(8);
  });
  it('push-ups stay max − 1, 3 sets', () => {
    expect(prescription(EXERCISES.pushup, '2026-12-29', 'football', []).text).toBe('3 × max − 1');
  });
});

describe('missed Tuesday', () => {
  it('offers the garage bonus on Wednesday if Tuesday was missed', () => {
    expect(missedStrengthC('2026-12-30', {}, [])).toBe('2026-12-29');
    const done = [{ date: '2026-12-29', session: 'strengthC' as const, status: 'complete' as const, entries: [] }];
    expect(missedStrengthC('2026-12-30', {}, done)).toBeNull();
    expect(missedStrengthC('2026-12-31', {}, [])).toBeNull();
    expect(missedStrengthC('2026-12-29', {}, [])).toBeNull();
  });
});
