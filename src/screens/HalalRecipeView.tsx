import { useState } from 'react';
import ServingSheet, { NutrientLine } from '../components/ServingSheet';
import { Badge, Card, Page } from '../components/ui';
import { HALAL_RECIPES } from '../data/halalRecipes';
import { db, syncHabitsFromDiary } from '../db';
import { useToday } from '../hooks';
import { PLAN } from '../plan';
import { makeEntry, type MealId, type Serving } from '../lib/food';
import { libraryPortion, libraryToFood, scaleIngredient } from '../lib/recipeLibrary';
import { TAG_LABELS, recipeTime, useCofidIndex } from './HalalRecipes';

export default function HalalRecipeView({ id, date: dateParam, meal: mealParam }: { id?: string | null; date?: string | null; meal?: string | null }) {
  const today = useToday();
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const index = useCofidIndex();
  const r = HALAL_RECIPES.find((x) => x.id === id);
  const [portions, setPortions] = useState(r?.portions ?? 1);
  const [logging, setLogging] = useState(false);

  const query = `date=${date}${mealParam ? `&meal=${mealParam}` : ''}`;
  const back = `#/food/library?${query}`;
  if (!r) {
    return (
      <Page title="Recipe not found" back={back}>
        <Card>That recipe isn't in the library any more.</Card>
      </Page>
    );
  }
  const meal = (PLAN.diary.meals.some((m) => m.id === mealParam) ? mealParam : r.meal) as MealId;
  const portion = index ? libraryPortion(r, index) : null;
  const max = PLAN.diary.recipeLibrary.maxPortions;

  const log = async (serving: Serving, qty: number, m: MealId) => {
    const food = libraryToFood(r, index!);
    // Keep one saved copy, so the recipe shows in Recent and My foods without piling up.
    const saved = await db.foods.filter((f) => f.libraryId === r.id).first();
    const foodId = saved?.id ?? (await db.foods.add({ ...food, createdAt: new Date().toISOString() }));
    await db.diary.add(makeEntry({ ...food, id: foodId }, serving, qty, date, m));
    await syncHabitsFromDiary(db, date);
    window.location.hash = `/food?date=${date}`;
  };

  const customise = async () => {
    const { libraryId: _lib, ...food } = libraryToFood(r, index!);
    void _lib;
    const newId = await db.foods.add({ ...food, name: `${r.name} (my version)`, createdAt: new Date().toISOString() });
    window.location.hash = `/food/recipe?id=${newId}&date=${date}&meal=${meal}`;
  };

  return (
    <Page title={r.name} subtitle={`${recipeTime(r)} · makes ${r.portions}`} back={back}>
      <Card>
        <p>{r.summary}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {r.tags.map((t) => (
            <Badge key={t} tone="slate">
              {TAG_LABELS[t]}
            </Badge>
          ))}
        </div>
        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="muted mb-2 text-xs font-medium uppercase tracking-wide">Per portion</div>
          {portion ? <NutrientLine n={portion} big /> : <p className="muted text-sm">Working it out…</p>}
        </div>
      </Card>

      <button className="btn-primary w-full" disabled={!index} onClick={() => setLogging(true)}>
        Log a portion
      </button>

      <Card>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="h2">Ingredients</h2>
          <div className="flex items-center gap-1" role="group" aria-label="Portions">
            <button className="btn-secondary h-12 w-12 px-0 text-xl" disabled={portions <= 1} onClick={() => setPortions(portions - 1)} aria-label="Fewer portions">
              −
            </button>
            <span className="w-24 text-center text-sm font-semibold tabular-nums" aria-live="polite">
              {portions} portion{portions === 1 ? '' : 's'}
            </span>
            <button className="btn-secondary h-12 w-12 px-0 text-xl" disabled={portions >= max} onClick={() => setPortions(portions + 1)} aria-label="More portions">
              +
            </button>
          </div>
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {r.ingredients.map((i, k) => {
            const s = scaleIngredient(i, portions / r.portions);
            return (
              <li key={k} className="flex gap-3 py-2">
                <span className="w-20 shrink-0 font-semibold tabular-nums">{s.amount}</span>
                <span className="min-w-0 flex-1">
                  {s.text}
                  {s.grams && <span className="muted text-sm"> ({s.grams})</span>}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="muted mt-2 text-xs">Weigh meat, rice and pasta raw. Spices and fresh herbs aren't counted in the calories.</p>
      </Card>

      <Card>
        <h2 className="h2 mb-2">Method</h2>
        <ol className="space-y-3">
          {r.method.map((m, k) => (
            <li key={k} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">{k + 1}</span>
              <span className="min-w-0 flex-1 pt-0.5 leading-relaxed">{m}</span>
            </li>
          ))}
        </ol>
      </Card>

      {(r.halalNotes || r.storage) && (
        <Card>
          {r.halalNotes && (
            <>
              <h2 className="h2 mb-1">Check the label</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {r.halalNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </>
          )}
          {r.storage && (
            <>
              <h2 className={`h2 mb-1 ${r.halalNotes ? 'mt-4' : ''}`}>Storing</h2>
              <p className="text-sm">{r.storage}</p>
            </>
          )}
        </Card>
      )}

      <button className="btn-secondary w-full" disabled={!index} onClick={customise}>
        Make my own version
      </button>
      <p className="muted text-center text-xs">Copies it to your recipes, where you can change ingredients and amounts.</p>

      {logging && index && <ServingSheet food={libraryToFood(r, index)} initialMeal={meal} onClose={() => setLogging(false)} onConfirm={log} />}
    </Page>
  );
}
