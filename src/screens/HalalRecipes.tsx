import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Card, Page } from '../components/ui';
import { HALAL_RECIPES, type LibraryRecipe, type RecipeTag } from '../data/halalRecipes';
import { db } from '../db';
import { useSettings, useToday } from '../hooks';
import { PLAN } from '../plan';
import { COFID_ATTRIBUTION, loadCofid } from '../lib/cofid';
import { dayProgress } from '../lib/food';
import { filterLibrary, indexCofid, libraryPortion, type CofidIndex, type LibraryFilter } from '../lib/recipeLibrary';

/** Loads the CoFID table once and returns it indexed by food code. */
export function useCofidIndex(): CofidIndex | null {
  const [index, setIndex] = useState<CofidIndex | null>(null);
  useEffect(() => {
    let live = true;
    loadCofid().then((rows) => live && setIndex(indexCofid(rows)));
    return () => {
      live = false;
    };
  }, []);
  return index;
}

export const TAG_LABELS: Record<RecipeTag, string> = {
  breakfast: 'Breakfast',
  quick: 'Quick',
  batch: 'Batch cook',
  lunchbox: 'Lunchbox',
  vegetarian: 'Meat-free',
};

export function recipeTime(r: LibraryRecipe): string {
  return `${r.minutes} min${r.timeNote ? ` ${r.timeNote}` : ''}`;
}

// Remembered while the app is open, so coming back from a recipe keeps the filter.
let lastFilter: LibraryFilter = 'all';

export default function HalalRecipes({ date: dateParam, meal }: { date?: string | null; meal?: string | null }) {
  const today = useToday();
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const targets = useSettings().targets;
  const entries = useLiveQuery(() => db.diary.where('date').equals(date).toArray(), [date]) ?? [];
  const kcalLeft = Math.max(0, dayProgress(entries, targets).kcalRemaining);
  const index = useCofidIndex();
  const [filter, setFilterState] = useState<LibraryFilter>(lastFilter);
  const setFilter = (f: LibraryFilter) => {
    lastFilter = f;
    setFilterState(f);
  };
  const list = useMemo(() => (index ? filterLibrary(HALAL_RECIPES, filter, index, kcalLeft) : []), [index, filter, kcalLeft]);
  const query = `date=${date}${meal ? `&meal=${meal}` : ''}`;

  const chips: [LibraryFilter, string][] = [
    ['all', 'All'],
    ['fits', `Fits ${date === today ? 'today' : 'this day'} (${kcalLeft.toLocaleString('en-GB')} kcal)`],
    ...(Object.entries(TAG_LABELS) as [RecipeTag, string][]),
  ];

  return (
    <Page title="Halal recipes" subtitle={`At least ${PLAN.diary.recipeLibrary.minProtein} g protein a portion · no fish`} back={meal ? `#/food/add?${query}` : `#/food?date=${date}`}>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chips.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`min-h-[44px] shrink-0 rounded-full px-4 text-sm font-semibold ${filter === id ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950' : 'bg-slate-100 dark:bg-slate-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {!index && <Card>Loading recipes…</Card>}
      {index && list.length === 0 && <Card>{filter === 'fits' ? `Nothing fits in the ${kcalLeft.toLocaleString('en-GB')} kcal you have left. Try another filter.` : 'No recipes match.'}</Card>}

      {index &&
        list.map((r) => {
          const p = libraryPortion(r, index);
          return (
            <a key={r.id} href={`#/food/library/view?id=${r.id}&${query}`} className="card block active:opacity-80">
              <div className="text-lg font-bold leading-snug">{r.name}</div>
              <div className="muted mt-0.5 text-sm">{r.summary}</div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="flex gap-5 tabular-nums">
                  <div>
                    <div className="text-2xl font-bold leading-none text-emerald-700 dark:text-emerald-400">
                      {Math.round(p.protein)}
                      <span className="text-sm font-semibold"> g</span>
                    </div>
                    <div className="muted mt-1 text-xs">protein</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold leading-none">{p.kcal}</div>
                    <div className="muted mt-1 text-xs">kcal</div>
                  </div>
                </div>
                <div className="muted text-right text-xs">
                  {recipeTime(r)}
                  <br />
                  {r.portions === 1 ? 'Makes 1' : `Makes ${r.portions}`}
                </div>
              </div>
              {(r.tags.includes('batch') || r.tags.includes('vegetarian')) && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.tags.includes('batch') && <Badge tone="sky">Batch cook</Badge>}
                  {r.tags.includes('vegetarian') && <Badge tone="slate">Meat-free</Badge>}
                </div>
              )}
            </a>
          );
        })}

      <p className="muted text-center text-[11px]">Nutrition is worked out from raw ingredient weights. {COFID_ATTRIBUTION}</p>
    </Page>
  );
}
