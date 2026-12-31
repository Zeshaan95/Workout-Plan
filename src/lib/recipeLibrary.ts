/** Halal recipe library: works out nutrition from CoFID ingredients, scales amounts and turns a recipe into a loggable food. */
import type { LibraryIngredient, LibraryRecipe, RecipeTag } from '../data/halalRecipes';
import { cofidToFood, type CofidRow } from './cofid';
import { gramsServing, recipeServings, recipeToFood, type Food, type Recipe, type RecipeItem, type Serving } from './food';

export type CofidIndex = Map<string, CofidRow>;

export function indexCofid(rows: CofidRow[]): CofidIndex {
  return new Map(rows.map((r) => [r[0], r]));
}

/** Ingredients that count towards the nutrition, as recipe items. Throws on an unknown food code. */
export function libraryItems(r: LibraryRecipe, index: CofidIndex): RecipeItem[] {
  return r.ingredients.flatMap((i) => {
    if (!i.code || !i.g) return [];
    const row = index.get(i.code);
    if (!row) throw new Error(`Unknown CoFID code ${i.code} in ${r.id}`);
    const food = cofidToFood(row);
    return [{ foodId: null, name: ingredientLabel(i), serving: gramsServing(food.per100g!, i.g, 'g'), qty: 1 }];
  });
}

/** Short name without the amount: "large onion", "halal chicken breast". */
export function ingredientLabel(i: LibraryIngredient): string {
  const label = i.name || i.unit || '';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function libraryToRecipe(r: LibraryRecipe, index: CofidIndex): Recipe {
  return { portions: r.portions, cookedWeightG: null, items: libraryItems(r, index) };
}

export function libraryPortion(r: LibraryRecipe, index: CofidIndex): Serving {
  return recipeServings(libraryToRecipe(r, index)).servings[0];
}

/** A food that logs by the portion. `libraryId` lets the app reuse one saved copy. */
export function libraryToFood(r: LibraryRecipe, index: CofidIndex): Food {
  return { ...recipeToFood(r.name, libraryToRecipe(r, index)), libraryId: r.id };
}

// ---------------------------------------------------------------------------
// Amounts
// ---------------------------------------------------------------------------

const QUARTERS = ['', '¼', '½', '¾'];

/** 1.5 → "1½", rounded to the nearest quarter (never below ¼). */
export function formatQuantity(n: number): string {
  const q = Math.max(1, Math.round(n * 4));
  const whole = Math.floor(q / 4);
  return `${whole || ''}${QUARTERS[q % 4]}`;
}

/** Kitchen-friendly grams: nearest 5 g from 50 g up. */
export function formatGrams(g: number): string {
  const r = g >= 50 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g));
  return `${r.toLocaleString('en-GB')} g`;
}

const INVARIANT = new Set(['tsp', 'tbsp']);
const IRREGULAR: Record<string, string> = { 'bay leaf': 'bay leaves', 'green chilli': 'green chillies' };

export function pluralUnit(unit: string, n: number): string {
  if (INVARIANT.has(unit) || Math.round(n * 4) <= 4) return unit;
  return IRREGULAR[unit] ?? `${unit}s`;
}

/** Amount and description for a number of portions: { amount: "2 cans", text: "chopped tomatoes", grams: "800 g" }. */
export function scaleIngredient(i: LibraryIngredient, factor: number): { amount: string; text: string; grams: string | null } {
  const withPrep = (s: string) => (i.prep ? `${s}, ${i.prep}` : s).replace(/^, /, '');
  const grams = i.g ? formatGrams(i.g * factor) : null;
  if (i.n != null && i.unit) {
    const n = i.n * factor;
    // The unit is the ingredient itself ("large onion"): read it as "2 | large onions, sliced".
    if (!i.name) return { amount: formatQuantity(n), text: withPrep(pluralUnit(i.unit, n)), grams };
    return { amount: `${formatQuantity(n)} ${pluralUnit(i.unit, n)}`, text: withPrep(i.name), grams };
  }
  return { amount: grams ?? '', text: withPrep(i.name), grams: null };
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

export type LibraryFilter = 'all' | 'fits' | RecipeTag;

export function filterLibrary(recipes: LibraryRecipe[], filter: LibraryFilter, index: CofidIndex, kcalLeft: number): LibraryRecipe[] {
  if (filter === 'all') return recipes;
  if (filter === 'fits') return recipes.filter((r) => libraryPortion(r, index).kcal <= kcalLeft);
  return recipes.filter((r) => r.tags.includes(filter));
}
