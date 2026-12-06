# Fat-Loss Hub — notes for future sessions

A personal, mobile-first, offline PWA for a 12-week fat-loss plan. You use it on an iPhone (sometimes a laptop). It has no backend, no accounts and no analytics. All data lives in IndexedDB.

## The plan (summary — `src/plan.ts` is the source of truth)

- **Dates:** week 1 begins Mon 9 Nov 2026 at 97.0 kg. The plan has 12 Monday–Sunday weeks and ends Sun 31 Jan 2027.
- **Goal:** 84.3 kg (2 st down).
- **Milestones:** 90.65 kg (1 st, around 18 Dec) and 87.5 kg (1.5 st, around 9 Jan).
- **History:** readings from 18 Oct 2026 (95.75 kg) are kept as history only.
- **Target path:** 7-day-average targets on each Sunday, linearly interpolated per day. Week 1 is 95.5, then about 1 kg a week to 84.3.
- **Week types:** football week is the default. The "Football this Thursday?" switch is per week and stored in the `weeks` table. A no-football week changes two things:
  - Thursday becomes a 50–60 min incline walk.
  - On Tuesday, Bulgarian split squats go to 1 rep short of failure instead of 2.
- **Football week schedule:**
  - Mon: jog
  - Tue: Strength C (garage, three supersets)
  - Wed: rest and cook-up
  - Thu: football
  - Fri: rest
  - Sat: Strength A (lower body)
  - Sun: Strength B (upper body), then the weekly review
- **Special days:**
  - Pull-up max tests on Sun 22 Nov and Sun 27 Dec, done first in Strength B.
  - Festive fortnight, 19 Dec – 1 Jan: weekday jog, Strength C and walk move to 10:00–11:30. Football's time is fixed.
- **Express Strength C** (`STRENGTH_SESSIONS.strengthC.express`): a 20-minute busy-day version with superset 1 (pull-ups + push-ups) and superset 2 (Bulgarian split squats + pike push-ups), 3 sets each, short warm-up. Chosen per session (`WorkoutLog.variant`); switching keeps sets already done (`switchVariant`). Same aims and progression; express pull-up totals are left out of rule 7. A missed Tuesday Strength C is offered on Wednesday's Today screen (`missedStrengthC`).
- **Hip mobility** (`HIP_ROUTINES` in `src/plan.ts`, player `src/screens/HipRoutine.tsx`, steps `src/lib/hips.ts`): a daily low-intensity routine for tight hips, not a hard session. It comes in two versions: the full routine (about 8 min) and a 3-minute desk reset for school days. The guided player runs get-ready, hold or reps, then the next step, with beeps and a screen wake lock. Finishing ticks the `hips` habit, which counts in weekly adherence.
- **Rest periods:**
  - Compound lifts (back squat, RDL, dumbbell bench, overhead press) and Strength B pull-ups rest 3–5 min. The timer defaults to 4 min, adjustable ±15 s. This was changed from 2–3 min at the user's request.
  - Accessories rest 60–90 s. Strength C supersets keep 60–90 s between alternating sets.
- **Rest-timer chime** (`src/lib/chime.ts`): iOS lets a web app either mix with other audio or ring on silent, not both. `settings.chimeMode` picks one:
  - `'mix'` is the default. It sets `navigator.audioSession.type = 'ambient'`: the chime plays over music without pausing it, but the silent switch mutes it.
  - `'silent'` sets the session to `'playback'`, with a silent `<audio>` play as the fallback on older iOS. It rings on silent, but iOS pauses other audio.
  - Never play a media element or use `'playback'` in `'mix'` mode, because that is what paused the user's music.
  - `unlockAudio()` runs on each set tap. `playChime()` plays a two-note bell when rest ends. The context is suspended between chimes.
  - `useWakeLock` (`src/lib/wakeLock.ts`) keeps the screen on during rest and the hip routine.
- **Jog progression:** 20–25 min in weeks 1–2, then +5 min each fortnight, capped at 35–40 min.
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
  6. Bodyweight moves: +1 rep per set each new plan week. Backpack once split squats or pull-ups pass 12 reps; feet raised once push-ups pass 20. Max-minus-one = latest tested max − 1 (`workouts.ts`).
  7. Strength warning when a compound top set or pull-up total reps drops two sessions in a row (`workouts.ts`).
  8. Milestone projection: least squares over the last 14 days of daily readings, needing at least 4 readings (`weight.ts`).
- **Food diary** (`src/lib/food.ts`, screens `Food`, `FoodAdd`, `FoodEdit`):
  - Diary by day with breakfast, lunch, dinner and snacks, against the daily targets. Same calorie target every day; exercise does not add calories.
  - Diary entries store a snapshot of the serving and nutrients, so editing or deleting a food never changes past days.
  - Online search and barcode lookup use Open Food Facts (toggle in Settings). Any food used is saved to the `foods` table for offline use.
  - Barcode scanning uses the native BarcodeDetector where available, otherwise ZXing (lazy-loaded; iPhone Safari needs this).
  - Diary totals write the day's kcal and protein habits (`syncHabitsFromDiary`, `fromDiary` flag).
  - UK generic foods come from CoFID 2021 (McCance and Widdowson, Open Government Licence v3.0), bundled offline as `src/data/cofid.json` and lazy-loaded (`src/lib/cofid.ts`). Regenerate it with `python3 scripts/build-cofid.py <CoFID xlsx>`. Keep the attribution (`COFID_ATTRIBUTION`) visible in the app.
  - Recipes are foods with `source: 'recipe'` and a `recipe` (ingredients, portions, optional cooked weight). They log by portion, or by grams when the cooked weight is known. Ingredients are added through the normal food search (`#/food/add?recipe=<id>`).
- **Photo logging** (`src/lib/photoFood.ts`, `src/components/PhotoLog.tsx`): a photo is shrunk to 1,568 px JPEG and sent with an optional note to Claude (`claude-opus-5-5`, structured output via `betaZodOutputFormat`, server-side refusal fallbacks) using the user's own Anthropic API key, called straight from the browser (`dangerouslyAllowBrowser`, no backend). Items are reviewed and edited before they go in the diary. The key lives in `settings.anthropicApiKey`; `exportAll` strips it and `importAll` keeps the device's key. Photos are not stored.
- **Interpretations** (where the brief was open):
  - "Lifts going down" (rule 3): the latest session is lower than the previous one on any compound lift or on pull-ups.
  - Dips and push-ups: "tested max" is a manually recorded max on the exercise card.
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
- **Icons:** to regenerate the PWA PNGs from `public/icon.svg`, run `node scripts/icons.cjs` (uses the pre-installed Playwright).
- **Logger pattern:** writes are serialised through a promise queue so a new log's `add` completes before later `put`s. A stale log from a previous date or session is never rendered.
