import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../plan';
import { buildStrengthLog, prescription, sessionExerciseKeys, supersetSteps } from './session';
import type { WorkoutLog } from './workouts';

describe('session templates', () => {
  it('Strength B includes the pull-up max test first, on test days only', () => {
    expect(sessionExerciseKeys('strengthB', '2026-11-22')[0]).toBe('pullupTest');
    expect(sessionExerciseKeys('strengthB', '2026-12-27')[0]).toBe('pullupTest');
    expect(sessionExerciseKeys('strengthB', '2026-11-15')).toEqual(['pullup', 'dbBench', 'ohp', 'cableRow', 'dip']);
  });
  it('Strength A is the five lower-body exercises in order', () => {
    expect(sessionExerciseKeys('strengthA', '2026-11-14')).toEqual(['backSquat', 'rdl', 'dbSplitSquat', 'legCurl', 'hangingLegRaiseA']);
  });
  it('Strength C alternates within each superset', () => {
    const log = buildStrengthLog('strengthC', '2026-11-10', 'football', []);
    const steps = supersetSteps(log).map((s) => `${s.label}:${log.entries[s.entryIndex].exerciseId}:${s.set + 1}`);
    expect(steps.slice(0, 4)).toEqual(['1A:pullup:1', '1B:pushup:1', '1A:pullup:2', '1B:pushup:2']);
    expect(steps).toHaveLength(8 + 6 + 6);
    expect(steps[8]).toBe('2A:bulgarianSplitSquat:1');
  });
  it('Bulgarian split squat cue follows the week type', () => {
    expect(prescription(EXERCISES.bulgarianSplitSquat, '2026-11-10', 'football', []).cue).toMatch(/stop 2 reps short/);
    expect(prescription(EXERCISES.bulgarianSplitSquat, '2026-11-10', 'noFootball', []).cue).toMatch(/stop 1 rep short/);
  });
  it('pre-fills last weight, adding 2.5 kg when every set hit the top of the range', () => {
    const prev: WorkoutLog[] = [
      { date: '2026-11-14', session: 'strengthA', status: 'complete', entries: [
        { exerciseId: 'backSquat', sets: [8, 8, 8].map((r) => ({ weightKg: 80, reps: r })) },
        { exerciseId: 'rdl', sets: [8, 7, 7].map((r) => ({ weightKg: 70, reps: r })) },
      ] },
    ];
    const log = buildStrengthLog('strengthA', '2026-11-21', 'football', prev);
    expect(log.entries[0].sets.map((s) => s.weightKg)).toEqual([82.5, 82.5, 82.5]);
    expect(log.entries[1].sets[0].weightKg).toBe(70);
    expect(log.entries[2].sets[0].weightKg).toBeNull();
  });
  it('pull-up aim is tested max − 1', () => {
    const p = prescription(EXERCISES.pullupC, '2026-11-10', 'football', []);
    expect(p.aim).toBe(6);
    expect(p.text).toBe('4 × max − 1');
  });
});

describe('express Strength C', () => {
  it('keeps the two key supersets at 3 sets each', async () => {
    const { buildStrengthLog, supersetSteps } = await import('./session');
    const log = buildStrengthLog('strengthC', '2026-12-08', 'football', [], 'express');
    expect(log.variant).toBe('express');
    expect(log.entries.map((e) => [e.defKey, e.sets.length])).toEqual([
      ['pullupC', 3], ['pushup', 3], ['bulgarianSplitSquat', 3], ['pikePushup', 3],
    ]);
    const steps = supersetSteps(log).map((s) => `${s.label}:${log.entries[s.entryIndex].exerciseId}:${s.set + 1}`);
    expect(steps).toHaveLength(12);
    expect(steps.slice(0, 2)).toEqual(['1A:pullup:1', '1B:pushup:1']);
    expect(steps[6]).toBe('2A:bulgarianSplitSquat:1');
  });
  it('uses the same rep aims and progression as the full session', async () => {
    const { prescription } = await import('./session');
    const p = prescription(EXERCISES.pullupC, '2026-12-08', 'football', []);
    expect(p.aim).toBe(6);
  });
  it('switching variant keeps sets already done', async () => {
    const { buildStrengthLog, switchVariant } = await import('./session');
    const full = buildStrengthLog('strengthC', '2026-12-08', 'football', []);
    full.entries[0].sets[0] = { reps: 7, done: true };
    full.entries[4].sets[0] = { reps: 11, done: true }; // hanging leg raises, not in express
    const express = switchVariant(full, 'express', 'football', []);
    expect(express.variant).toBe('express');
    expect(express.entries[0].sets).toHaveLength(3);
    expect(express.entries[0].sets[0]).toEqual({ reps: 7, done: true });
    expect(express.entries.some((e) => e.defKey === 'hangingLegRaiseC')).toBe(true);
    expect(express.entries.some((e) => e.defKey === 'slGluteBridge')).toBe(false);
    const back = switchVariant(express, 'full', 'football', []);
    expect(back.variant).toBeUndefined();
    expect(back.entries.find((e) => e.defKey === 'pullupC')!.sets).toHaveLength(4);
    expect(back.entries.find((e) => e.defKey === 'hangingLegRaiseC')!.sets[0]).toEqual({ reps: 11, done: true });
  });
  it('express pull-up totals are left out of the strength warning', async () => {
    const { strengthWarnings } = await import('./workouts');
    const pull = (date: string, reps: number[], variant?: 'express') => ({
      date, session: 'strengthC' as const, status: 'complete' as const, variant,
      entries: [{ exerciseId: 'pullup', sets: reps.map((r) => ({ reps: r, done: true })) }],
    });
    // 24 → 18 → 18 looks like two drops if express counted; it shouldn't.
    expect(strengthWarnings([pull('2026-11-24', [6, 6, 6, 6]), pull('2026-12-01', [6, 6, 6], 'express'), pull('2026-12-08', [6, 6, 5], 'express')])).toEqual([]);
  });
});

describe('missed Tuesday', () => {
  it('suggests Strength C on Wednesday if Tuesday was missed', async () => {
    const { missedStrengthC } = await import('./session');
    expect(missedStrengthC('2026-12-09', {}, [])).toBe('2026-12-08');
    const done = [{ date: '2026-12-08', session: 'strengthC' as const, status: 'complete' as const, entries: [] }];
    expect(missedStrengthC('2026-12-09', {}, done)).toBeNull();
    const doneWed = [{ date: '2026-12-09', session: 'strengthC' as const, status: 'complete' as const, entries: [] }];
    expect(missedStrengthC('2026-12-09', {}, doneWed)).toBeNull();
    expect(missedStrengthC('2026-12-10', {}, [])).toBeNull(); // Thursday
    expect(missedStrengthC('2026-12-08', {}, [])).toBeNull(); // Tuesday itself
  });
});

describe('express prescription text', () => {
  it('shows 3 sets when the set count is overridden', async () => {
    const { prescription } = await import('./session');
    expect(prescription(EXERCISES.pullupC, '2026-12-08', 'football', [], 3).text).toBe('3 × max − 1');
    expect(prescription(EXERCISES.bulgarianSplitSquat, '2026-12-08', 'football', [], 3).text).toBe('3 × 10–12 each leg');
  });
});
