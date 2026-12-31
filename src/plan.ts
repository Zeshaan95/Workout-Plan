/**
 * THE PLAN — single source of truth.
 *
 * Every number, rule threshold, session and both week types live here. Change
 * the plan by editing this file only; the logic in src/lib reads from it.
 */
import type { ISODate } from './lib/dates';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SessionId =
  | 'jog'
  | 'strengthC'
  | 'restCook'
  | 'football'
  | 'restSteps'
  | 'strengthA'
  | 'strengthB'
  | 'walk';

export type ExerciseKind = 'weighted' | 'bodyweight' | 'test';

export type Muscle = 'quads' | 'hamstrings' | 'glutes' | 'chest' | 'back' | 'shoulders';

export interface ExerciseDef {
  id: string;
  name: string;
  kind: ExerciseKind;
  /** Main barbell/dumbbell lifts. Drives the strength warning (rule 7) and the Compound badge. */
  compound?: boolean;
  sets: number;
  /** Rep range. For max-minus-one moves these are unused (aim comes from the tested max). */
  repMin?: number;
  repMax?: number;
  perSide?: boolean;
  /** Push-ups: latest tested max − 1 per set. */
  maxMinusOne?: boolean;
  /** Pull-ups: first aim is the tested max minus this, kept inside the rep range. */
  aimFromMaxMinus?: number;
  /** Bodyweight moves with a rep range: once every set reaches the top, suggest a backpack. */
  loadWhenAllTop?: boolean;
  /** Default rest in seconds for the rest timer. */
  restSec: number;
  /** Rest shown to the user, e.g. "3 min". */
  restLabel: string;
  /** Short coaching cue shown on the exercise card. */
  cue?: string;
  /** Suggest a loaded backpack once any set passes this many reps. */
  backpackAfter?: number;
  /** Suggest feet-raised once reps pass this. */
  feetRaisedAfter?: number;
  /** Only on pull-up test days (Full body B). */
  testDayOnly?: boolean;
  /** Muscles trained (first = main). Used to check weekly frequency and sets. */
  muscles?: Muscle[];
  /** No longer in any session; kept so old logs still show. */
  retired?: boolean;
}

/** One exercise, or two done as an alternating pair (one set of each, resting between). */
export interface Block {
  keys: string[];
  /** Rest after each set in this block. Defaults to the exercise's own rest. */
  restSec?: number;
}

export interface StrengthSession {
  id: 'strengthA' | 'strengthB' | 'strengthC';
  name: string;
  short: string;
  location: string;
  length: string;
  warmUp: string[];
  rules: string[];
  blocks: Block[];
  progression?: string[];
}

export interface DayPlanDef {
  session: SessionId;
  title: string;
  length: string;
  when: string;
  notes?: string[];
}

export type WeekType = 'football' | 'noFootball';

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

const units = {
  kgPerStone: 6.35029,
  lbPerKg: 2.20462,
};

// ---------------------------------------------------------------------------
// Exercises (revised Dec 2026 after a review against ACSM 2026 resistance-training
// guidance: every muscle at least twice a week from the weekend sessions alone,
// about 10 sets per muscle per week with the bonus session, 1–2 reps in reserve)
// ---------------------------------------------------------------------------

const REST_3 = { restSec: 180, restLabel: '3 min' };
const REST_2 = { restSec: 120, restLabel: '2 min' };
const REST_90 = { restSec: 90, restLabel: '90 s' };
const RIR = 'Stop 1–2 reps short of failure';

export const EXERCISES: Record<string, ExerciseDef> = {
  // Gym
  backSquat: { id: 'backSquat', name: 'Back squat', kind: 'weighted', compound: true, sets: 3, repMin: 5, repMax: 8, ...REST_3, cue: RIR, muscles: ['quads', 'glutes'] },
  rdl: { id: 'rdl', name: 'Romanian deadlift', kind: 'weighted', compound: true, sets: 3, repMin: 6, repMax: 8, ...REST_3, cue: RIR, muscles: ['hamstrings', 'glutes'] },
  dbSplitSquat: { id: 'dbSplitSquat', name: 'Dumbbell split squats', kind: 'weighted', sets: 3, repMin: 10, repMax: 10, perSide: true, ...REST_90, cue: `Each leg · ${RIR.toLowerCase()}`, muscles: ['quads', 'glutes'] },
  legCurl: { id: 'legCurl', name: 'Leg curl (lying or seated)', kind: 'weighted', sets: 3, repMin: 10, repMax: 15, ...REST_90, cue: RIR, muscles: ['hamstrings'] },
  dbBench: { id: 'dbBench', name: 'Dumbbell bench press', kind: 'weighted', compound: true, sets: 3, repMin: 8, repMax: 10, ...REST_90, cue: RIR, muscles: ['chest', 'shoulders'] },
  cableRow: { id: 'cableRow', name: 'Seated cable row', kind: 'weighted', sets: 3, repMin: 10, repMax: 12, ...REST_90, cue: RIR, muscles: ['back'] },
  ohp: { id: 'ohp', name: 'Overhead press (barbell or dumbbell)', kind: 'weighted', compound: true, sets: 3, repMin: 6, repMax: 10, ...REST_2, cue: RIR, muscles: ['shoulders'] },
  inclineDbPress: { id: 'inclineDbPress', name: 'Incline dumbbell press', kind: 'weighted', sets: 2, repMin: 8, repMax: 12, ...REST_90, cue: RIR, muscles: ['chest', 'shoulders'] },
  pullupTest: { id: 'pullupTest', name: 'Pull-up max test', kind: 'test', sets: 1, testDayOnly: true, restSec: 180, restLabel: 'Rest 3 min before working sets', cue: 'Test day: do this first, strict reps only' },
  pullup: { id: 'pullup', name: 'Pull-ups', kind: 'bodyweight', sets: 3, repMin: 4, repMax: 8, aimFromMaxMinus: 2, loadWhenAllTop: true, ...REST_2, cue: 'About 2 reps short of failure · same reps every set', muscles: ['back'] },

  // Garage bonus
  bulgarianSplitSquat: { id: 'bulgarianSplitSquat', name: 'Bulgarian split squats', kind: 'bodyweight', sets: 3, repMin: 10, repMax: 12, perSide: true, ...REST_90, backpackAfter: 12, cue: `Rear foot on a chair or step · each leg · ${RIR.toLowerCase()}`, muscles: ['quads', 'glutes'] },
  pushup: { id: 'pushup', name: 'Push-ups', kind: 'bodyweight', sets: 3, maxMinusOne: true, restSec: 75, restLabel: '60–90 s', feetRaisedAfter: 20, cue: 'Max minus one · feet on a step once past 20 reps', muscles: ['chest', 'shoulders'] },
  pullupC: { id: 'pullup', name: 'Pull-ups', kind: 'bodyweight', sets: 3, repMin: 4, repMax: 8, aimFromMaxMinus: 2, loadWhenAllTop: true, restSec: 75, restLabel: '60–90 s', cue: 'About 2 reps short of failure · same reps every set', muscles: ['back'] },
  sliderLegCurl: { id: 'sliderLegCurl', name: 'Towel-slide leg curls', kind: 'bodyweight', sets: 3, repMin: 8, repMax: 12, ...REST_90, cue: 'On your back, heels on a towel on a smooth floor, hips up, curl your heels in', muscles: ['hamstrings'] },

  // Retired in the Dec 2026 review (kept so older logs still display)
  hangingLegRaiseA: { id: 'hangingLegRaise', name: 'Hanging leg raises', kind: 'bodyweight', sets: 3, repMin: 10, repMax: 12, ...REST_90, retired: true },
  dip: { id: 'dip', name: 'Dips', kind: 'bodyweight', sets: 3, maxMinusOne: true, ...REST_90, retired: true },
  pikePushup: { id: 'pikePushup', name: 'Pike push-ups', kind: 'bodyweight', sets: 3, repMin: 8, repMax: 12, ...REST_90, retired: true },
  slGluteBridge: { id: 'slGluteBridge', name: 'Single-leg glute bridges', kind: 'bodyweight', sets: 3, repMin: 12, repMax: 12, perSide: true, ...REST_90, retired: true },
};

// ---------------------------------------------------------------------------
// Strength sessions
// ---------------------------------------------------------------------------

const GYM_RULES = [
  'Every set: stop 1–2 reps short of failure',
  'Rest 3 min on squats and Romanian deadlifts, 2 min on pull-ups and overhead press, 90 s on everything else',
  'Pairs: one set of each, alternating, with the rest between',
];

export const STRENGTH_SESSIONS: Record<'strengthA' | 'strengthB' | 'strengthC', StrengthSession> = {
  strengthA: {
    id: 'strengthA',
    name: 'Full body A',
    short: 'Full body A',
    location: 'Gym',
    length: '55 min',
    warmUp: ['5 min bike or rower', '2 lighter warm-up sets of back squat'],
    rules: GYM_RULES,
    blocks: [
      { keys: ['backSquat'] },
      { keys: ['dbBench', 'cableRow'], restSec: 90 },
      { keys: ['legCurl'] },
      { keys: ['pullup'] },
    ],
  },
  strengthB: {
    id: 'strengthB',
    name: 'Full body B',
    short: 'Full body B',
    location: 'Gym',
    length: '55 min',
    warmUp: ['5 min bike or rower', '2 lighter warm-up sets of Romanian deadlift'],
    rules: GYM_RULES,
    blocks: [
      { keys: ['pullupTest'] },
      { keys: ['rdl'] },
      { keys: ['ohp', 'pullup'], restSec: 120 },
      { keys: ['dbSplitSquat'] },
      { keys: ['inclineDbPress'] },
    ],
  },
  strengthC: {
    id: 'strengthC',
    name: 'Garage bonus',
    short: 'Garage bonus',
    location: 'Garage',
    length: '25 min',
    warmUp: ['3 min skipping or jogging on the spot', '10 bodyweight squats', '1 × 8 scapular pull-ups'],
    rules: ['Bonus session: the weekend already trains everything twice, so this adds volume', 'Every set: stop 1–2 reps short of failure', 'Push-ups and pull-ups: one set of each, alternating, 60–90 s rest between'],
    blocks: [
      { keys: ['bulgarianSplitSquat'] },
      { keys: ['pushup', 'pullupC'], restSec: 75 },
      { keys: ['sliderLegCurl'] },
    ],
    progression: ['Add a rep per set each week while form stays strict', 'Past 12 reps on split squats, add a loaded backpack (start at 2.5–5 kg)'],
  },
};

// ---------------------------------------------------------------------------
// Weekly schedule — two week types (football is optional)
// ---------------------------------------------------------------------------

const FOOTBALL_WEEK: DayPlanDef[] = [
  { session: 'restSteps', title: 'Rest: steps (12,000)', length: '—', when: '—' },
  { session: 'strengthC', title: 'Garage bonus: full body', length: '25 min', when: 'After school (or Wednesday if missed)', notes: ['Bonus: the weekend sessions already train every muscle twice'] },
  { session: 'restCook', title: 'Rest: steps and cook-up', length: '—', when: '—' },
  { session: 'football', title: 'Football (optional)', length: '60 min', when: 'Evening' },
  { session: 'restSteps', title: 'Rest: steps (12,000)', length: '—', when: '—' },
  { session: 'strengthA', title: 'Full body A (gym)', length: '55 min', when: 'Morning, 08:00–10:00' },
  { session: 'strengthB', title: 'Full body B (gym), then weekly review and cook-up', length: '55 min', when: 'Morning, 08:00–10:00' },
];

const NO_FOOTBALL_WEEK: DayPlanDef[] = FOOTBALL_WEEK.map((d, i) =>
  i === 3 ? { session: 'restSteps', title: 'Rest: steps (a long walk counts)', length: '—', when: '—' } : d,
);

export const WEEK_TYPES: Record<WeekType, DayPlanDef[]> = {
  football: FOOTBALL_WEEK,
  noFootball: NO_FOOTBALL_WEEK,
};

/** Sessions that count as "hard" / trackable for the habit "session done". */
export const REST_SESSIONS: SessionId[] = ['restCook', 'restSteps'];

// ---------------------------------------------------------------------------
// Hip mobility (daily, low intensity, not a hard session)
// ---------------------------------------------------------------------------

export interface HipMove {
  id: string;
  name: string;
  cue: string;
  /** Hold time in seconds (timed moves). */
  seconds?: number;
  /** Reps (counted moves). */
  reps?: number;
  /** Done once per side. */
  perSide?: boolean;
}

export interface HipRoutine {
  id: 'full' | 'desk';
  name: string;
  length: string;
  when: string;
  moves: HipMove[];
}

export const HIP_ROUTINES: Record<'full' | 'desk', HipRoutine> = {
  full: {
    id: 'full',
    name: 'Hip routine',
    length: 'about 8 min',
    when: 'Evenings, rest days, or straight after a session while warm',
    moves: [
      { id: 'kneelingHipFlexor', name: 'Half-kneeling hip flexor stretch', cue: 'Back knee on a cushion. Tuck your pelvis under and squeeze the back glute, then shift forward until you feel the front of the hip. Tall chest.', seconds: 60, perSide: true },
      { id: 'hip9090', name: '90/90 hip switches', cue: 'Sit with both knees bent at 90°. Rotate both knees to the other side slowly, staying tall. Use your hands behind you if needed.', reps: 8, perSide: true },
      { id: 'pigeon', name: 'Pigeon stretch (or figure-4 on your back)', cue: 'Front shin across, back leg long. Hinge forward over the front leg until you feel the outer hip. Breathe slowly.', seconds: 60, perSide: true },
      { id: 'adductorRock', name: 'Adductor rock-backs', cue: 'On hands and knees, one leg out to the side, foot flat. Sit your hips back towards your heel, then return.', reps: 10, perSide: true },
      { id: 'deepSquatHold', name: 'Deep squat hold', cue: 'Hold the pull-up bar, a door frame or a chair. Sit as low as you comfortably can, heels down, and gently push your knees out with your elbows.', seconds: 60 },
      { id: 'gluteBridgeHold', name: 'Glute bridge hold', cue: 'Lift your hips and squeeze your glutes hard to switch the front of the hips off. Ribs down.', seconds: 30 },
    ],
  },
  desk: {
    id: 'desk',
    name: 'Desk reset',
    length: '3 min',
    when: 'At school: break time, lunch or after the last lesson',
    moves: [
      { id: 'standingHipFlexor', name: 'Standing hip flexor stretch', cue: 'Split stance, back heel up. Tuck your pelvis under and squeeze the back glute until you feel the front of the hip.', seconds: 30, perSide: true },
      { id: 'seatedFigure4', name: 'Seated figure-4', cue: 'On a chair, ankle on the opposite knee. Sit tall and lean forward gently from the hips.', seconds: 30, perSide: true },
      { id: 'squatToStand', name: 'Deep squat hold', cue: 'Hold a desk or door frame and sit down into a deep squat, heels down. Breathe.', seconds: 45 },
    ],
  },
};

export const HIP_SAFETY = 'Stretch to a mild pull, never pain. Stop if you feel pinching in the front of the hip, and see a GP or physio for pain rather than tightness.';

export const SESSION_LABELS: Record<SessionId, string> = {
  jog: 'Jog',
  strengthC: 'Garage bonus',
  restCook: 'Rest: steps and cook-up',
  football: 'Football',
  restSteps: 'Rest: steps only',
  strengthA: 'Full body A (gym)',
  strengthB: 'Full body B (gym)',
  walk: 'Walk',
};

// ---------------------------------------------------------------------------
// The plan
// ---------------------------------------------------------------------------

export interface TargetPoint {
  week: number;
  date: ISODate;
  kg: number;
  note?: string;
}

export const PLAN = {
  units,

  startDate: '2026-11-09' as ISODate,
  endDate: '2027-01-31' as ISODate,
  totalWeeks: 12,
  startKg: 97.0,
  goalKg: 84.3,
  historyStart: '2026-10-18' as ISODate,

  milestones: [
    { id: '1st', label: '1 stone down', kg: 90.65, expected: '2026-12-18' as ISODate },
    { id: '1.5st', label: '1.5 stone down', kg: 87.5, expected: '2027-01-09' as ISODate },
    { id: '2st', label: '2 stone down', kg: 84.3, expected: '2027-01-31' as ISODate },
  ],

  /** 7-day-average target path. Week 0 is the start point (Mon 9 Nov). Interpolate linearly. */
  targetPath: [
    { week: 0, date: '2026-11-09', kg: 97.0, note: 'Week 1 start' },
    { week: 1, date: '2026-11-15', kg: 95.5, note: 'About 1.5 kg off in week 1, partly water' },
    { week: 2, date: '2026-11-22', kg: 94.5 },
    { week: 3, date: '2026-11-29', kg: 93.5 },
    { week: 4, date: '2026-12-06', kg: 92.4, note: 'Behind-schedule check (rule 4)' },
    { week: 5, date: '2026-12-13', kg: 91.4 },
    { week: 6, date: '2026-12-20', kg: 90.4, note: '1 stone down around 18 Dec' },
    { week: 7, date: '2026-12-27', kg: 89.4, note: 'Festive fortnight' },
    { week: 8, date: '2027-01-03', kg: 88.4, note: 'About 88.7 kg on 1 Jan' },
    { week: 9, date: '2027-01-10', kg: 87.4, note: '1.5 stone down around 9 Jan' },
    { week: 10, date: '2027-01-17', kg: 86.3 },
    { week: 11, date: '2027-01-24', kg: 85.3 },
    { week: 12, date: '2027-01-31', kg: 84.3, note: '2 stone down' },
  ] as TargetPoint[],

  festive: {
    start: '2026-12-19' as ISODate,
    end: '2027-01-01' as ISODate,
    weekdayTime: '10:00–11:30',
    /** Weekday sessions whose time moves during the festive fortnight. */
    movableSessions: ['strengthC'] as SessionId[],
    note: 'Festive fortnight: the garage bonus moves to 10:00–11:30. Football is optional, so switch it off if it stops for the holidays.',
  },

  pullupTestDays: ['2026-11-22', '2026-12-27'] as ISODate[],
  previousPullupBest: 7,


  waist: {
    baselineDate: '2026-11-09' as ISODate,
    firstSunday: '2026-11-22' as ISODate,
    everyDays: 14,
  },

  dailyTargets: {
    kcal: 1900,
    kcalFloor: 1750,
    proteinMin: 160,
    proteinMax: 180,
    fat: 60,
    carbs: 170,
    fibre: 30,
    steps: 12000,
    waterMin: 2.5,
    waterMax: 3,
    sleepMin: 7,
    sleepMax: 8,
    creatine: true,
  },
  dailyTargetNotes: {
    kcal: 'Never below 1,750; same on no-football weeks',
    protein: 'About 40 g × 4 meals',
    carbs: 'Mostly around training',
    steps: 'From 9 Nov 2026',
    creatine: 'Daily, with no stopping or starting mid-plan',
  },

  rules: {
    /** Rule 1 */
    avgWindowDays: 7,
    avgMinReadings: 3,
    /** Rule 2 */
    statusToleranceKg: 0.5,
    /** Rule 3 */
    adjustmentFrom: '2026-11-22' as ISODate,
    onPaceMin: 0.9,
    onPaceMax: 1.4,
    slowMin: 0.5,
    tooFastOver: 1.5,
    extraSteps: 2000,
    kcalCut: 150,
    kcalAddCarbs: 150,
    /** Rule 4 */
    week4CheckDate: '2026-12-06' as ISODate,
    week4ThresholdKg: 2,
    /** Rule 5 */
    gymIncrementKg: 2.5,
    /** Rule 8 */
    projectionWindowDays: 14,
    projectionMinReadings: 4,
  },

  foodAudit: {
    days: 3,
    oilGhee: { label: 'Oil or ghee (1 tbsp)', kcal: 120, protein: 0 },
  },

  /** Food diary. Daily targets come from dailyTargets above (editable in Settings). */
  diary: {
    meals: [
      { id: 'breakfast', label: 'Breakfast' },
      { id: 'lunch', label: 'Lunch' },
      { id: 'dinner', label: 'Dinner' },
      { id: 'snacks', label: 'Snacks' },
    ],
    /** "About 40 g × 4 meals". */
    proteinPerMeal: 40,
    /** Open Food Facts (free, open, no account). UK site for UK products. */
    onlineSource: {
      name: 'Open Food Facts',
      searchUrl: 'https://uk.openfoodfacts.org/cgi/search.pl',
      productUrl: 'https://world.openfoodfacts.org/api/v2/product/',
      fields: 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity',
      pageSize: 25,
    },
    /** Halal recipe library (src/data/halalRecipes.ts): minimum protein per portion, and what counts as quick. */
    recipeLibrary: { minProtein: 40, quickMinutes: 25, maxPortions: 12 },
    /** Photo analysis with Claude (your own Anthropic API key, stored only on the phone). */
    photo: {
      model: 'claude-opus-5-5',
      effort: 'medium' as const,
      maxTokens: 16000,
      /** Long edge in pixels; larger photos are scaled down before sending. */
      maxImagePx: 1568,
      jpegQuality: 0.85,
    },
  },

  defaultHeightCm: 174,

  seed: {
    bodyComp: {
      date: '2026-10-18' as ISODate,
      weightKg: 95.75,
      bmi: 31.6,
      bodyFatPct: 31.8,
      subcutaneousFatPct: 27.6,
      visceralFat: 14,
      muscleMassKg: 62.05,
      skeletalMusclePct: 43.9,
      boneMassKg: 3.25,
      fatFreeMassKg: 65.3,
      bmrKcal: 1773,
      bodyWaterPct: 49.2,
      proteinPct: 15.6,
      metabolicAge: 36,
    },
    weighIns: [
      { date: '2026-10-18', kg: 95.75 },
      { date: '2026-10-27', kg: 96.95 },
      { date: '2026-10-28', kg: 96.95 },
      { date: '2026-10-29', kg: 96.5 },
      { date: '2026-10-31', kg: 96.35 },
      { date: '2026-11-09', kg: 97.0, note: 'Week 1 start' },
    ] as { date: ISODate; kg: number; note?: string }[],
  },
};

export type DailyTargets = typeof PLAN.dailyTargets;

/** Gym compound lifts tracked by the strength warning (rule 7) and strength charts. */
export const GYM_LIFTS = ['backSquat', 'rdl', 'dbBench', 'ohp', 'dbSplitSquat', 'legCurl', 'cableRow', 'inclineDbPress'];
export const COMPOUND_LIFTS = Object.values(EXERCISES)
  .filter((e) => e.compound)
  .map((e) => e.id);
export const BODYWEIGHT_MOVES = ['pullup', 'pushup', 'bulgarianSplitSquat', 'sliderLegCurl'];
/** Exercises dropped in the Dec 2026 review; shown in charts only if they have history. */
export const RETIRED_MOVES = ['dip', 'pikePushup', 'hangingLegRaise', 'slGluteBridge'];

/** Exercise display info by logged id (A/C variants share an id, e.g. hanging leg raises). */
export function exerciseName(id: string): string {
  const def = Object.values(EXERCISES).find((e) => e.id === id);
  return def?.name ?? id;
}
