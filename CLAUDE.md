# Fat-Loss Hub — notes for future sessions

A personal, mobile-first, offline PWA for a 12-week fat-loss plan. You use it on an iPhone (sometimes a laptop). It has no backend, no accounts and no analytics. All data lives in IndexedDB.

## The plan (summary — `src/plan.ts` is the source of truth)

- **Dates:** week 1 begins Mon 9 Nov 2026 at 97.0 kg. The plan has 12 Monday–Sunday weeks and ends Sun 31 Jan 2027.
- **Goal:** 84.3 kg (2 st down).
- **Milestones:** 90.65 kg (1 st, around 18 Dec) and 87.5 kg (1.5 st, around 9 Jan).
- **History:** readings from 18 Oct 2026 (95.75 kg) are kept as history only.
- **Target path:** 7-day-average targets on each Sunday, linearly interpolated per day. Week 1 is 95.5, then about 1 kg a week to 84.3.
- **Training plan (revised 21 Dec 2026):** the user asked for a critical review against the evidence, disregarding earlier training preferences.
  - **Sources:** ACSM 2026 resistance-training position stand (each muscle at least twice a week; about 10 sets per muscle per week for growth; failure, equipment type and periodisation don't change outcomes). ACSM 2009 weight-loss stand (resistance training doesn't enhance weight loss but preserves lean mass). ISSN 2017 diets and body composition (an energy deficit drives fat loss).
  - **Full body A, Saturday (gym, 55 min):** back squat 3 × 5–8; dumbbell bench 3 × 8–10 paired with seated cable row 3 × 10–12; leg curl 3 × 10–15; pull-ups 3 × 4–8.
  - **Full body B, Sunday (gym, 55 min):** pull-up test on test days; Romanian deadlift 3 × 6–8; overhead press 3 × 6–10 paired with pull-ups 3 × 4–8; dumbbell split squats 3 × 10 each leg; incline dumbbell press 2 × 8–12.
  - **Garage bonus, Tuesday (25 min, optional):** Bulgarian split squats 3 × 10–12; push-ups paired with pull-ups, 3 sets each; towel-slide leg curls 3 × 8–12.
  - **Frequency and volume:** the weekend alone trains every major muscle at least twice. With the bonus, quads and hamstrings get 9 sets a week, chest 8 and back 12 (this is tested). Sessions are stored as `blocks` (a single exercise or an alternating pair) in `STRENGTH_SESSIONS`.
  - **Effort:** every set stops 1–2 reps short of failure.
  - **Rest:** 3 min on squat and RDL, 2 min on pull-ups and overhead press, 90 s on everything else. The garage pair rests 60–90 s.
  - **Cut:** the Monday jog (steps do this job), hanging leg raises, dips, pike push-ups and single-leg glute bridges. These are kept as `retired` definitions so old logs still display, and retired moves chart only if they have history.
  - **Week:** Mon steps, Tue garage bonus, Wed rest and cook-up, Thu football (optional; a no-football week makes Thursday a steps day), Fri steps, Sat Full body A, Sun Full body B then the weekly review.
- **Special days:**
  - Pull-up max tests on Sun 22 Nov and Sun 27 Dec, done first in Full body B.
  - Festive fortnight, 19 Dec – 1 Jan: the garage bonus moves to 10:00–11:30. Football's time is fixed.
- **Express garage session:** removed in the Dec 2026 review, because the garage bonus is itself 25 min. `WorkoutLog.variant` stays for old logs. A missed Tuesday garage session is still offered on Wednesday's Today screen (`missedStrengthC`).
- **Hip mobility** (`HIP_ROUTINES` in `src/plan.ts`, player `src/screens/HipRoutine.tsx`, steps `src/lib/hips.ts`): a daily low-intensity routine for tight hips, not a hard session. It comes in two versions: the full routine (about 8 min) and a 3-minute desk reset for school days. The guided player runs get-ready, hold or reps, then the next step, with beeps and a screen wake lock. Finishing ticks the `hips` habit, which counts in weekly adherence.
- **Rest-timer chime** (`src/lib/chime.ts`): iOS lets a web app either mix with other audio or ring on silent, not both. `settings.chimeMode` picks one:
  - `'mix'` is the default. It sets `navigator.audioSession.type = 'ambient'`: the chime plays over music without pausing it, but the silent switch mutes it.
  - `'silent'` sets the session to `'playback'`, with a silent `<audio>` play as the fallback on older iOS. It rings on silent, but iOS pauses other audio.
  - Never play a media element or use `'playback'` in `'mix'` mode, because that is what paused the user's music.
  - `unlockAudio()` runs on each set tap. `playChime()` plays a two-note bell when rest ends. The context is suspended between chimes.
  - `useWakeLock` (`src/lib/wakeLock.ts`) keeps the screen on during rest and the hip routine.
- **Daily targets:**
  - 1,900 kcal (floor 1,750)
  - 160–180 g protein, about 60 g fat, about 170 g carbs, 30 g or more fibre
  - 12,000 steps, 2.5–3 L water, 7–8 h sleep
  - Creatine daily
- **Rules** (all in `src/lib`, each unit-tested):
  1. 7-day average: the earliest reading per day, at least 3 readings in the window (`weight.ts`).
  2. Weekly status: within ±0.5 kg of target is on track; above is behind; below is ahead (`weight.ts`).
  3. Adjustment advice from Sun 22 Nov. Rate = (avg 14 days ago, or 97.0) − (avg today), ÷ 2 (`rules.ts`).
  4. Week 4 check on Sun 6 Dec: more than 2 kg above target pushes the goal date back at the plan's pace (`rules.ts`).
  5. Gym lifts: all sets at the top of the range means +2.5 kg (`workouts.ts`).
  6. Bodyweight moves: +1 rep per set each new plan week. Pull-ups (3 × 4–8): the first aim is tested max − 2, reps stop rising at 8, and once every set hits 8 the app suggests a backpack and dropping back to 4. Bulgarian split squats: a backpack once past 12. Push-ups: max − 1, feet raised once past 20 (`workouts.ts`).
  7. Strength warning when a compound top set, or pull-up average reps per set, drops two sessions in a row (`workouts.ts`). Reps per set keeps 3- and 4-set sessions comparable.
  8. Milestone projection: least squares over the last 14 days of daily readings, needing at least 4 readings (`weight.ts`).
- **Food diary** (`src/lib/food.ts`, screens `Food`, `FoodAdd`, `FoodEdit`):
  - Diary by day with breakfast, lunch, dinner and snacks, against the daily targets. Same calorie target every day; exercise does not add calories.
  - Diary entries store a snapshot of the serving and nutrients, so editing or deleting a food never changes past days.
  - Online search and barcode lookup use Open Food Facts (toggle in Settings). Any food used is saved to the `foods` table for offline use.
  - Barcode scanning uses the native BarcodeDetector where available, otherwise ZXing (lazy-loaded; iPhone Safari needs this).
  - Diary totals write the day's kcal and protein habits (`syncHabitsFromDiary`, `fromDiary` flag).
  - UK generic foods come from CoFID 2021 (McCance and Widdowson, Open Government Licence v3.0), bundled offline as `src/data/cofid.json` and lazy-loaded (`src/lib/cofid.ts`). Regenerate it with `python3 scripts/build-cofid.py <CoFID xlsx>`. Keep the attribution (`COFID_ATTRIBUTION`) visible in the app.
  - Recipes are foods with `source: 'recipe'` and a `recipe` (ingredients, portions, optional cooked weight). They log by portion, or by grams when the cooked weight is known. Ingredients are added through the normal food search (`#/food/add?recipe=<id>`).
- **Halal recipe library** (`src/data/halalRecipes.ts`, logic `src/lib/recipeLibrary.ts`, screens `HalalRecipes`, `HalalRecipeView`, routes `#/food/library` and `#/food/library/view?id=`): 17 built-in recipes, each with at least 40 g protein a portion (`PLAN.diary.recipeLibrary.minProtein`) and at most 600 kcal.
  - The user asked for halal food only and **no fish or shellfish for now**. `recipeLibrary.test.ts` enforces the protein minimum, no fish (including anchovy or Worcestershire sauce), nothing haram, and that all meat is labelled halal.
  - Nutrition is never typed in. Each weighed ingredient has a CoFID code and raw grams for the whole recipe, and the app computes the rest. Leave amounts out of the method text, because the ingredient list scales with portions.
  - Logging saves one copy to `foods` (matched by `libraryId`). "Make my own version" makes a separate editable recipe with no `libraryId`.
- **Photo logging** (`src/lib/photoFood.ts`, `src/components/PhotoLog.tsx`): a photo is shrunk to 1,568 px JPEG and sent with an optional note to Claude (`claude-opus-5-5`, structured output via `betaZodOutputFormat`, server-side refusal fallbacks) using the user's own Anthropic API key, called straight from the browser (`dangerouslyAllowBrowser`, no backend). Items are reviewed and edited before they go in the diary. The key lives in `settings.anthropicApiKey`; `exportAll` strips it and `importAll` keeps the device's key. Photos are not stored.
- **Interpretations** (where the brief was open):
  - "Lifts going down" (rule 3): the latest session is lower than the previous one on any compound lift or on pull-ups.
  - Push-ups: "tested max" is a manually recorded max on the exercise card.
  - Habit met: kcal within 1,750–1,900; protein 160 g or more; the other targets at or above their minimum.

## Code conventions

- **Stack:** React 18, TypeScript (strict), Vite 5, Tailwind 3, Recharts, Dexie 4 (`dexie-react-hooks`), `vite-plugin-pwa`, Vitest.
- **Config:** every plan number and rule threshold goes in `src/plan.ts`. Never hard-code plan values in screens or logic.
- **Logic:** pure, framework-free functions live in `src/lib/*.ts`, with `*.test.ts` alongside. Screens only compose them.
- **Dates:** ISO `YYYY-MM-DD` strings with UTC arithmetic (`src/lib/dates.ts`). Display in UK format ("31 Oct 2026") via `formatUK*`.
- **Units:** kg is primary, with st/lb alongside (`formatStLb`).
- **Data:** `src/db.ts` holds the tables (weighIns, bodyComps, weeks, workouts, checkIns, habits, foodAudit, settings, and from v2 foods, diary, savedMeals). When adding a table, bump the Dexie version and add it to `TABLES` so backup covers it.
- **Routing:** hash-based (`src/router.ts`), so static hosting needs no rewrites. `?date=YYYY-MM-DD` on `#/today` previews any day.
- **Language and UI:** British English. Mobile-first at 390 × 844, with 48 px+ tap targets. Use `inputMode="decimal"` / `"numeric"` via `NumInput`.
- **Commands:** `npm test` (Vitest), `npm run build` (tsc + Vite + service worker), `npm run dev`.
- **Deploy:** `netlify.toml` and `vercel.json` publish `dist/`, with `sw.js`/`index.html` set to no-cache. See README for the deploy and iPhone install steps.
- **Icons:** `public/icon.svg` is a kettlebell with a falling trend line, full bleed, with the artwork inside the central 80% circle so it also works as a maskable icon. To regenerate the PNGs, run `node scripts/icons.cjs` (uses the pre-installed Playwright).
  - When the artwork changes, bump the `apple-touch-icon-vN.png` name, because Safari caches it by URL.
  - iOS never updates the icon of an installed Home Screen app. Removing the app from the Home Screen deletes its data, so tell the user to export a backup before reinstalling.
- **Logger pattern:** writes are serialised through a promise queue so a new log's `add` completes before later `put`s. A stale log from a previous date or session is never rendered.
