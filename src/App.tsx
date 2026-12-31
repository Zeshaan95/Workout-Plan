import { useEffect, useState } from 'react';
import { db, seedIfEmpty } from './db';
import { useSettings } from './hooks';
import { setChimeMode } from './lib/chime';
import { go, useRoute } from './router';
import CatchUp from './screens/CatchUp';
import CheckIn from './screens/CheckIn';
import FoodDiary from './screens/Food';
import FoodAdd from './screens/FoodAdd';
import FoodAudit from './screens/FoodAudit';
import FoodEdit from './screens/FoodEdit';
import RecipeEdit from './screens/RecipeEdit';
import Habits from './screens/Habits';
import HalalRecipes from './screens/HalalRecipes';
import HalalRecipeView from './screens/HalalRecipeView';
import HipRoutine from './screens/HipRoutine';
import Logger from './screens/Logger';
import More from './screens/More';
import PlanView from './screens/PlanView';
import Progress from './screens/Progress';
import SettingsScreen from './screens/Settings';
import Today from './screens/Today';
import WeighIns from './screens/WeighIns';

const TABS = [
  { path: '/today', label: 'Today', icon: '◉' },
  { path: '/food', label: 'Food', icon: '◒' },
  { path: '/log', label: 'Workout', icon: '◆' },
  { path: '/weigh', label: 'Weight', icon: '⚖' },
  { path: '/progress', label: 'Progress', icon: '↗' },
  { path: '/more', label: 'More', icon: '≡' },
];

const MORE_PATHS = ['/hips', '/more', '/checkin', '/habits', '/audit', '/settings', '/plan', '/catchup'];

/** Apply the chime mode from Settings. */
function useChimeMode() {
  const { chimeMode } = useSettings();
  useEffect(() => setChimeMode(chimeMode ?? 'mix'), [chimeMode]);
}

function useTheme() {
  const { theme } = useSettings();
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

export default function App() {
  const route = useRoute();
  const [ready, setReady] = useState(false);
  useTheme();
  useChimeMode();

  useEffect(() => {
    (async () => {
      const firstRun = await seedIfEmpty(db);
      if (navigator.storage?.persist) {
        try {
          const granted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
          await db.settings.update('app', { persistGranted: granted });
        } catch {
          /* not supported */
        }
      }
      setReady(true);
      if (firstRun) go('/catchup', { first: '1' });
    })();
  }, []);

  if (!ready) return null;

  const dateOverride = route.params.get('date');
  let screen;
  switch (route.path) {
    case '/weigh':
      screen = <WeighIns />;
      break;
    case '/food':
      screen = <FoodDiary date={dateOverride} />;
      break;
    case '/food/add':
      screen = <FoodAdd date={dateOverride} meal={route.params.get('meal')} recipe={route.params.get('recipe')} />;
      break;
    case '/food/new':
      screen = <FoodEdit id={route.params.get('id')} date={dateOverride} meal={route.params.get('meal')} barcode={route.params.get('barcode')} />;
      break;
    case '/food/library':
      screen = <HalalRecipes date={dateOverride} meal={route.params.get('meal')} />;
      break;
    case '/food/library/view':
      screen = <HalalRecipeView key={route.params.get('id')} id={route.params.get('id')} date={dateOverride} meal={route.params.get('meal')} />;
      break;
    case '/food/recipe':
      screen = <RecipeEdit id={route.params.get('id')} date={dateOverride} meal={route.params.get('meal')} />;
      break;
    case '/log':
      screen = <Logger date={dateOverride} session={route.params.get('session')} />;
      break;
    case '/hips':
      screen = <HipRoutine version={route.params.get('version')} />;
      break;
    case '/progress':
      screen = <Progress />;
      break;
    case '/more':
      screen = <More />;
      break;
    case '/checkin':
      screen = <CheckIn date={dateOverride} />;
      break;
    case '/habits':
      screen = <Habits date={dateOverride} />;
      break;
    case '/audit':
      screen = <FoodAudit />;
      break;
    case '/settings':
      screen = <SettingsScreen />;
      break;
    case '/plan':
      screen = <PlanView week={route.params.get('week')} />;
      break;
    case '/catchup':
      screen = <CatchUp first={route.params.get('first') === '1'} />;
      break;
    default:
      screen = <Today dateOverride={dateOverride} />;
  }

  const active = route.path.startsWith('/food') ? '/food' : MORE_PATHS.includes(route.path) ? '/more' : TABS.some((t) => t.path === route.path) ? route.path : '/today';

  return (
    <>
      <main>{screen}</main>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map((t) => (
            <li key={t.path} className="flex-1">
              <a
                href={`#${t.path}`}
                className={`flex h-14 flex-col items-center justify-center text-xs font-medium ${active === t.path ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
              >
                <span className="text-xl leading-none">{t.icon}</span>
                <span className="mt-1">{t.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
