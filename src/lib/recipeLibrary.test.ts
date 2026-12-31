import { describe, expect, it } from 'vitest';
import data from '../data/cofid.json';
import { HALAL_RECIPES } from '../data/halalRecipes';
import { PLAN } from '../plan';
import type { CofidRow } from './cofid';
import { itemAsFood, recipeTotals } from './food';
import { filterLibrary, formatGrams, formatQuantity, indexCofid, libraryPortion, libraryToFood, libraryToRecipe, scaleIngredient } from './recipeLibrary';

const index = indexCofid((data as unknown as { foods: CofidRow[] }).foods);
const words = (r: (typeof HALAL_RECIPES)[number]) => [r.name, r.summary, ...r.ingredients.flatMap((i) => [i.name, i.unit ?? '', i.prep ?? '']), ...r.method].join(' | ').toLowerCase();

describe('every recipe in the halal library', () => {
  it.each(HALAL_RECIPES.map((r) => [r.name, r] as const))('%s: at least 40 g protein, sensible calories', (_n, r) => {
    const p = libraryPortion(r, index);
    expect(PLAN.diary.recipeLibrary.minProtein).toBe(40);
    expect(p.protein).toBeGreaterThanOrEqual(PLAN.diary.recipeLibrary.minProtein);
    // Four meals a day have to fit 1,900 kcal, so no single one may be huge.
    expect(p.kcal).toBeGreaterThan(300);
    expect(p.kcal).toBeLessThanOrEqual(600);
  });
  it('contains no fish or shellfish, including hidden ones', () => {
    const fish = /\b(fish|tuna|salmon|cod|haddock|mackerel|sardines?|anchov\w*|prawns?|shrimps?|crab|mussels?|squid|oyster|worcester\w*)\b/;
    for (const r of HALAL_RECIPES) expect(words(r), r.id).not.toMatch(fish);
  });
  it('contains nothing haram', () => {
    const haram = /\b(pork|bacon|ham|gammon|chorizo|pancetta|prosciutto|lard|gelatine|wine|beer|ale|sherry|brandy|rum|mirin|parmesan)\b/;
    for (const r of HALAL_RECIPES) expect(words(r), r.id).not.toMatch(haram);
  });
  it('names all meat as halal, and vegetarian recipes have none', () => {
    const meat = /\b(chicken|turkey|beef|lamb|steak|mince)\b/;
    for (const r of HALAL_RECIPES) {
      const meats = r.ingredients.filter((i) => meat.test(i.name));
      for (const i of meats) expect(i.name, r.id).toMatch(/^halal /);
      expect(meats.length === 0, r.id).toBe(r.tags.includes('vegetarian'));
    }
  });
  it('has unique ids, a food code for every weighed ingredient, and valid codes', () => {
    expect(new Set(HALAL_RECIPES.map((r) => r.id)).size).toBe(HALAL_RECIPES.length);
    for (const r of HALAL_RECIPES) {
      for (const i of r.ingredients) {
        expect(!!i.g, `${r.id}: ${i.name || i.unit}`).toBe(!!i.code);
        if (i.code) expect(index.has(i.code), i.code).toBe(true);
      }
    }
  });
  it('quick recipes really are quick, and batch recipes make several portions with storage advice', () => {
    for (const r of HALAL_RECIPES) {
      if (r.tags.includes('quick')) expect(r.minutes, r.id).toBeLessThanOrEqual(PLAN.diary.recipeLibrary.quickMinutes);
      if (r.tags.includes('batch')) {
        expect(r.portions, r.id).toBeGreaterThanOrEqual(3);
        expect(r.storage, r.id).toBeTruthy();
      }
    }
  });
});

describe('nutrition and logging', () => {
  const karahi = HALAL_RECIPES.find((r) => r.id === 'chicken-karahi')!;
  it('adds up the ingredients and divides by portions', () => {
    const total = recipeTotals(libraryToRecipe(karahi, index));
    expect(libraryPortion(karahi, index).kcal).toBe(Math.round(total.kcal / 4));
    // 650 g chicken alone: 650 × 24.0 / 100 = 156 g
    expect(total.protein).toBeGreaterThan(156);
  });
  it('becomes a food that logs by the portion and remembers its library id', () => {
    const f = libraryToFood(karahi, index);
    expect(f).toMatchObject({ name: 'Chicken karahi with rice', source: 'recipe', libraryId: 'chicken-karahi' });
    expect(f.servings).toHaveLength(1);
    expect(f.servings[0].label).toBe('1 portion');
  });
  it('ingredients stay editable in grams after making your own version', () => {
    const chicken = libraryToRecipe(karahi, index).items[0];
    const f = itemAsFood(chicken);
    expect(chicken.serving.label).toBe('650 g');
    expect(f.per100g).toMatchObject({ kcal: 106, protein: 24 });
  });
  it('filters by tag and by calories left today', () => {
    expect(filterLibrary(HALAL_RECIPES, 'all', index, 0)).toHaveLength(HALAL_RECIPES.length);
    expect(filterLibrary(HALAL_RECIPES, 'fits', index, 450).every((r) => libraryPortion(r, index).kcal <= 450)).toBe(true);
    expect(filterLibrary(HALAL_RECIPES, 'fits', index, 100)).toEqual([]);
    for (const t of ['breakfast', 'quick', 'batch', 'lunchbox', 'vegetarian'] as const) expect(filterLibrary(HALAL_RECIPES, t, index, 0).length, t).toBeGreaterThan(1);
  });
});

describe('scaling amounts', () => {
  it('formats quantities to the nearest quarter and grams to the nearest 5', () => {
    expect([0.25, 0.5, 1, 1.5, 2.75, 0.1].map(formatQuantity)).toEqual(['¼', '½', '1', '1½', '2¾', '¼']);
    expect([7, 32.4, 162.5, 1300].map(formatGrams)).toEqual(['7 g', '32 g', '165 g', '1,300 g']);
  });
  it('scales weights, cans, spoons and whole items, with plurals', () => {
    expect(scaleIngredient({ g: 650, name: 'halal chicken breast', prep: 'diced' }, 0.5)).toEqual({ amount: '325 g', text: 'halal chicken breast, diced', grams: null });
    expect(scaleIngredient({ n: 1, unit: 'can', name: 'chopped tomatoes', g: 400 }, 2)).toEqual({ amount: '2 cans', text: 'chopped tomatoes', grams: '800 g' });
    expect(scaleIngredient({ n: 1, unit: 'large onion', name: '', prep: 'sliced', g: 150 }, 2)).toEqual({ amount: '2', text: 'large onions, sliced', grams: '300 g' });
    expect(scaleIngredient({ n: 2, unit: 'tsp', name: 'paprika' }, 0.25)).toEqual({ amount: '½ tsp', text: 'paprika', grams: null });
    expect(scaleIngredient({ n: 2, unit: 'bay leaf', name: '' }, 1).text).toBe('bay leaves');
    expect(scaleIngredient({ name: 'Fresh coriander and salt' }, 3)).toEqual({ amount: '', text: 'Fresh coriander and salt', grams: null });
  });
});
