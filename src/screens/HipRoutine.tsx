import { useEffect, useMemo, useRef, useState } from 'react';
import { beep } from '../components/RestTimer';
import { Card, Page } from '../components/ui';
import { db } from '../db';
import { useToday } from '../hooks';
import { HIP_ROUTINES, HIP_SAFETY } from '../plan';
import { routineSeconds, routineSteps } from '../lib/hips';

const READY_SECONDS = 5;
type Phase = 'intro' | 'ready' | 'work' | 'done';

/** Hands-free guided hip routine: get ready → hold (or reps) → next, with beeps and the screen kept awake. */
export default function HipRoutine({ version }: { version?: string | null }) {
  const today = useToday();
  const routine = HIP_ROUTINES[version === 'desk' ? 'desk' : 'full'];
  const steps = useMemo(() => routineSteps(routine), [routine]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [endAt, setEndAt] = useState(0);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const step = steps[idx];

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  // Keep the screen on while the routine runs (iOS 16.4+).
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if ((phase === 'ready' || phase === 'work') && !wake.current) nav.wakeLock?.request('screen').then((w) => (wake.current = w)).catch(() => {});
    if ((phase === 'done' || phase === 'intro') && wake.current) {
      wake.current.release().catch(() => {});
      wake.current = null;
    }
  }, [phase]);
  useEffect(() => () => void wake.current?.release().catch(() => {}), []);

  const startStep = (i: number) => {
    setIdx(i);
    setPhase('ready');
    setPausedLeft(null);
    setEndAt(Date.now() + READY_SECONDS * 1000);
  };

  const finish = async () => {
    setPhase('done');
    beep();
    const h = await db.habits.get(today);
    await db.habits.put({ ...(h ?? { date: today }), date: today, hips: true });
  };

  const next = () => (idx + 1 < steps.length ? startStep(idx + 1) : finish());

  const left = pausedLeft ?? Math.max(0, Math.ceil((endAt - now) / 1000));

  // Advance timers.
  useEffect(() => {
    if (pausedLeft != null || left > 0) return;
    if (phase === 'ready') {
      beep();
      if (step.seconds) {
        setPhase('work');
        setEndAt(Date.now() + step.seconds * 1000);
      } else setPhase('work'); // reps: wait for "Done"
    } else if (phase === 'work' && step.seconds) {
      next();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase, pausedLeft]);

  const togglePause = () => {
    if (pausedLeft != null) {
      setEndAt(Date.now() + pausedLeft * 1000);
      setPausedLeft(null);
    } else setPausedLeft(left);
  };

  const minutes = Math.round(routineSeconds(routine, READY_SECONDS) / 60);
  const upNext = steps[idx + 1];
  const sideLabel = (s?: 'left' | 'right') => (s ? (s === 'left' ? 'Left side' : 'Right side') : '');

  return (
    <Page title={routine.name} subtitle={`${routine.length} · ${routine.when}`} back="#/today">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(['full', 'desk'] as const).map((v) => (
          <a key={v} href={`#/hips?version=${v}`} className={`rounded-lg py-2 text-center text-sm font-semibold ${routine.id === v ? 'bg-white shadow dark:bg-slate-900' : 'muted'}`}>
            {HIP_ROUTINES[v].name} · {HIP_ROUTINES[v].length}
          </a>
        ))}
      </div>

      {phase === 'intro' && (
        <>
          <Card className="p-0">
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {routine.moves.map((m, i) => (
                <li key={m.id} className="px-4 py-3">
                  <div className="font-semibold">
                    {i + 1}. {m.name}
                  </div>
                  <div className="muted text-sm">
                    {m.seconds ? `${m.seconds} s hold` : `${m.reps} reps`}
                    {m.perSide ? ' each side' : ''}
                  </div>
                  <div className="mt-1 text-sm">{m.cue}</div>
                </li>
              ))}
            </ol>
          </Card>
          <p className="muted text-xs">{HIP_SAFETY}</p>
          <button className="btn-primary w-full" onClick={() => startStep(0)}>
            Start · about {minutes} min
          </button>
        </>
      )}

      {(phase === 'ready' || phase === 'work') && step && (
        <>
          <Card className={phase === 'work' ? 'ring-2 ring-emerald-500' : ''}>
            <div className="muted text-xs font-semibold uppercase tracking-wide">
              Step {idx + 1} of {steps.length} {step.side ? `· ${sideLabel(step.side)}` : ''}
            </div>
            <div className="mt-1 text-2xl font-bold leading-tight">{step.name}</div>
            <div className="mt-6 text-center">
              {phase === 'ready' ? (
                <>
                  <div className="muted text-sm font-semibold uppercase">Get ready</div>
                  <div className="text-7xl font-bold tabular-nums">{left}</div>
                </>
              ) : step.seconds ? (
                <>
                  <div className="text-sm font-semibold uppercase text-emerald-600">Hold</div>
                  <div className="text-7xl font-bold tabular-nums">{left}</div>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold uppercase text-emerald-600">Reps</div>
                  <div className="text-7xl font-bold tabular-nums">{step.reps}</div>
                </>
              )}
            </div>
            <p className="mt-6 text-base leading-relaxed">{step.cue}</p>
          </Card>
          {phase === 'work' && !step.seconds ? (
            <button className="btn-primary h-16 w-full text-lg" onClick={next}>
              Done ✓
            </button>
          ) : (
            <button className="btn-secondary h-14 w-full" onClick={togglePause}>
              {pausedLeft != null ? 'Resume' : 'Pause'}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-secondary" disabled={idx === 0} onClick={() => startStep(idx - 1)}>
              ‹ Back
            </button>
            <button className="btn-secondary" onClick={next}>
              Skip ›
            </button>
          </div>
          {upNext && (
            <p className="muted text-center text-sm">
              Up next: {upNext.name}
              {upNext.side ? ` (${upNext.side})` : ''}
            </p>
          )}
        </>
      )}

      {phase === 'done' && (
        <Card className="text-center">
          <div className="text-5xl">✓</div>
          <div className="mt-2 text-xl font-bold">Hips done for today</div>
          <p className="muted mt-1 text-sm">Ticked in today's habits. Little and often is what loosens tight hips, so the 3-minute desk reset counts too.</p>
          <div className="mt-4 grid gap-2">
            <a className="btn-primary" href="#/today">
              Back to Today
            </a>
            <button className="btn-secondary" onClick={() => startStep(0)}>
              Go again
            </button>
          </div>
        </Card>
      )}
    </Page>
  );
}
