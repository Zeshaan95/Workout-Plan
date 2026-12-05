import { useEffect, useRef } from 'react';

type WakeLockSentinel = { release: () => Promise<void> };
type WakeNav = Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } };

/** Keep the screen on while `active` (Safari 16.4+; re-acquired when the app comes back to the front). */
export function useWakeLock(active: boolean): void {
  const lock = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    const nav = navigator as WakeNav;
    let cancelled = false;
    const acquire = () => {
      if (!active || lock.current || document.visibilityState !== 'visible') return;
      nav.wakeLock
        ?.request('screen')
        .then((l) => {
          if (cancelled) void l.release().catch(() => {});
          else lock.current = l;
        })
        .catch(() => {});
    };
    const onVis = () => {
      lock.current = null; // the system drops it when hidden
      acquire();
    };
    if (active) {
      acquire();
      document.addEventListener('visibilitychange', onVis);
    }
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock.current?.release().catch(() => {});
      lock.current = null;
    };
  }, [active]);
}
