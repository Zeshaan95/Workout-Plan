/** Turns a hip routine into the steps the guided player walks through. */
import type { HipRoutine } from '../plan';

export interface HipStep {
  moveId: string;
  name: string;
  cue: string;
  side?: 'left' | 'right';
  seconds?: number;
  reps?: number;
}

export function routineSteps(r: HipRoutine): HipStep[] {
  return r.moves.flatMap((m) => {
    const base = { moveId: m.id, name: m.name, cue: m.cue, seconds: m.seconds, reps: m.reps };
    return m.perSide ? [{ ...base, side: 'left' as const }, { ...base, side: 'right' as const }] : [base];
  });
}

/** Rough length in seconds: holds, plus about 3 s a rep, plus a short get-ready gap per step. */
export function routineSeconds(r: HipRoutine, readySeconds = 5): number {
  return routineSteps(r).reduce((t, s) => t + (s.seconds ?? (s.reps ?? 0) * 3) + readySeconds, 0);
}
