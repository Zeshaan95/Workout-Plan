import { describe, expect, it } from 'vitest';
import { HIP_ROUTINES } from '../plan';
import { routineSeconds, routineSteps } from './hips';

describe('hip routines', () => {
  it('splits per-side moves into left and right steps', () => {
    const steps = routineSteps(HIP_ROUTINES.full);
    expect(steps.slice(0, 2).map((s) => [s.moveId, s.side])).toEqual([['kneelingHipFlexor', 'left'], ['kneelingHipFlexor', 'right']]);
    expect(steps.find((s) => s.moveId === 'deepSquatHold')?.side).toBeUndefined();
    expect(steps).toHaveLength(10);
  });
  it('full is about 8 minutes and the desk reset about 3', () => {
    expect(Math.round(routineSeconds(HIP_ROUTINES.full) / 60)).toBe(8);
    expect(Math.round(routineSeconds(HIP_ROUTINES.desk) / 60)).toBe(3);
  });
});
