/**
 * Builds a pre-filled workout log for a session, the per-exercise prescription,
 * and the blocks (single exercises or alternating pairs) the logger shows.
 */
import { EXERCISES, PLAN, STRENGTH_SESSIONS, type ExerciseDef, type SessionId, type WeekType } from '../plan';
import type { ISODate } from './dates';
import { addDays } from './dates';
import { dayPlan, isPullupTestDay, type FootballMap } from './schedule';
import {
  bodyweightProgression,
  gymProgression,
  lastTime,
  latestTestedMax,
  topSetWeight,
  type ExerciseEntry,
  type HistoryItem,
  type Suggestion,
  type WorkoutLog,
} from './workouts';

export type StrengthId = 'strengthA' | 'strengthB' | 'strengthC';

export function isStrength(s: SessionId): s is StrengthId {
  return s === 'strengthA' || s === 'strengthB' || s === 'strengthC';
}

/** EXERCISES keys for a session in the order they are performed. Test-only moves appear on test days only. */
export function sessionExerciseKeys(session: StrengthId, date: ISODate): string[] {
  return STRENGTH_SESSIONS[session].blocks.flatMap((b) => b.keys).filter((k) => !EXERCISES[k].testDayOnly || isPullupTestDay(date));
}

export function defForEntry(e: ExerciseEntry): ExerciseDef {
  return EXERCISES[e.defKey ?? e.exerciseId] ?? Object.values(EXERCISES).find((d) => d.id === e.exerciseId)!;
}

export interface Prescription {
  text: string;
  /** Reps to aim for per set (used as the input placeholder). */
  aim: number | null;
  aimBasis?: string;
  cue?: string;
  suggestions: Suggestion[];
  last: HistoryItem | null;
  testedMax: { reps: number; date: ISODate | null } | null;
}

/** Aim for working pull-ups straight after a test: tested max minus the gap, kept in the rep range. */
export function aimFromTest(def: ExerciseDef, testedReps: number): number {
  const gap = def.aimFromMaxMinus ?? 1;
  const raw = testedReps - gap;
  return Math.max(def.repMin ?? 1, Math.min(def.repMax ?? raw, raw));
}

export function prescription(def: ExerciseDef, date: ISODate, _weekType: WeekType, logs: WorkoutLog[], sets: number = def.sets): Prescription {
  const last = def.kind === 'test' ? null : lastTime(logs, def.id, date);
  const each = def.perSide ? ' each leg' : '';
  const cue = def.cue;

  if (def.kind === 'test') {
    const prev = latestTestedMax(logs.filter((l) => l.date < date), 'pullup');
    return { text: '1 × max, strict reps only', aim: null, cue, suggestions: [], last: null, testedMax: prev };
  }

  if (def.kind === 'weighted') {
    const lastEntry = last?.entry ?? null;
    const s = gymProgression(def, lastEntry);
    return {
      text: `${sets} × ${def.repMin === def.repMax ? def.repMax : `${def.repMin}–${def.repMax}`}${each}`,
      aim: def.repMax ?? null,
      cue,
      suggestions: s ? [s] : [],
      last,
      testedMax: null,
    };
  }

  const testedMax = def.maxMinusOne || def.aimFromMaxMinus ? latestTestedMax(logs, def.id, date) : null;
  const bw = bodyweightProgression(def, last, testedMax, date);
  const range = def.maxMinusOne ? 'max − 1' : def.repMin === def.repMax ? `${def.repMax}` : `${def.repMin}–${def.repMax}`;
  return {
    text: `${sets} × ${range}${each}`,
    aim: bw.aim,
    aimBasis: bw.basis,
    cue,
    suggestions: bw.suggestions,
    last,
    testedMax,
  };
}

/** A fresh log for a strength session, with sets pre-filled from last time (and +2.5 kg where rule 5 says so). */
export function buildStrengthLog(session: StrengthId, date: ISODate, weekType: WeekType, logs: WorkoutLog[]): WorkoutLog {
  const entries: ExerciseEntry[] = sessionExerciseKeys(session, date).map((key) => {
    const def = EXERCISES[key];
    const p = prescription(def, date, weekType, logs);
    const lastEntry = p.last?.entry;
    let weight: number | null = null;
    if (def.kind === 'weighted' && lastEntry) {
      const top = topSetWeight(lastEntry);
      weight = top != null ? top + (p.suggestions.some((s) => s.kind === 'weight') ? PLAN.rules.gymIncrementKg : 0) : null;
    }
    const pack = lastEntry?.sets.find((s) => s.backpackKg)?.backpackKg ?? null;
    return {
      exerciseId: def.id,
      defKey: key,
      feetRaised: def.id === 'pushup' ? !!lastEntry?.feetRaised : undefined,
      sets: Array.from({ length: def.sets }, () => ({
        weightKg: def.kind === 'weighted' ? weight : null,
        reps: null,
        backpackKg: def.kind === 'bodyweight' ? pack : null,
        done: false,
      })),
    };
  });
  return { date, session, status: 'in-progress', startedAt: new Date().toISOString(), entries };
}

export interface LogBlock {
  /** Indexes into log.entries: one exercise, or two done as an alternating pair. */
  entries: number[];
  restSec: number;
}

/**
 * Group a log's entries into the session's blocks. Entries that match a configured pair are
 * shown as that pair; anything else (older logs from the previous plan) is shown on its own.
 */
export function logBlocks(log: WorkoutLog): LogBlock[] {
  const used = new Set<number>();
  const out: LogBlock[] = [];
  const cfg = isStrength(log.session) ? STRENGTH_SESSIONS[log.session].blocks : [];
  for (const b of cfg) {
    const idx = b.keys.map((k) => log.entries.findIndex((e, i) => !used.has(i) && e.defKey === k));
    if (idx.some((i) => i < 0)) continue;
    idx.forEach((i) => used.add(i));
    const own = Math.max(...idx.map((i) => defForEntry(log.entries[i]).restSec));
    out.push({ entries: idx, restSec: b.restSec ?? own });
  }
  log.entries.forEach((e, i) => {
    if (!used.has(i)) out.push({ entries: [i], restSec: defForEntry(e).restSec });
  });
  // Keep the order the exercises appear in the log.
  return out.sort((a, b) => Math.min(...a.entries) - Math.min(...b.entries));
}

export interface BlockStep {
  entryIndex: number;
  set: number;
  /** "A" / "B" within a pair, or "" for a single exercise. */
  side: '' | 'A' | 'B';
}

/** Order of sets within a block: alternating A/B for a pair, straight through otherwise. */
export function blockSteps(log: WorkoutLog, block: LogBlock): BlockStep[] {
  const n = Math.max(...block.entries.map((i) => log.entries[i].sets.length));
  const steps: BlockStep[] = [];
  for (let set = 0; set < n; set++) {
    block.entries.forEach((i, k) => {
      if (set < log.entries[i].sets.length) steps.push({ entryIndex: i, set, side: block.entries.length > 1 ? (k === 0 ? 'A' : 'B') : '' });
    });
  }
  return steps;
}

/** On a rest day after a missed Tuesday garage session, suggest doing it today. */
export function missedStrengthC(date: ISODate, football: FootballMap, logs: WorkoutLog[]): ISODate | null {
  const today = dayPlan(date, football);
  const yesterday = addDays(date, -1);
  if (!today.isRest || dayPlan(yesterday, football).session !== 'strengthC') return null;
  const done = logs.some((l) => l.session === 'strengthC' && l.status === 'complete' && (l.date === yesterday || l.date === date));
  return done ? null : yesterday;
}
