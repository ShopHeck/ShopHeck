import type { LoggedMealSlot, Macros, ServingUnit } from '../data/nutrition/types';

// Re-exported so app code can reach the nutrition vocabulary from one place.
export type { LoggedMealSlot, ServingUnit };

export type OffSeasonGoal = 'base-building' | 'strength' | 'maintain' | 'recovery';

export type WeightClass =
  | 'Strawweight'
  | 'Flyweight'
  | 'Bantamweight'
  | 'Featherweight'
  | 'Lightweight'
  | 'Welterweight'
  | 'Middleweight'
  | 'Light Heavyweight'
  | 'Heavyweight'
  | 'Super Heavyweight';

export type ExperienceLevel = 'Beginner' | 'Amateur' | 'Semi-Pro' | 'Professional';
export type Sport = 'Boxing' | 'MMA' | 'Muay Thai' | 'Kickboxing' | 'Wrestling' | 'BJJ' | 'Bare Knuckle';
export type UserRole = 'fighter' | 'coach';

export interface FightCamp {
  id: string;
  /** Undefined for off-season plans */
  fightDate?: string;
  opponent?: string;
  weightClass: WeightClass;
  currentWeight: number;
  targetWeight: number;
  rounds: number;
  roundDuration: number;
  sport: Sport;
  experienceLevel: ExperienceLevel;
  campWeeks: number;
  startDate: string;
  createdAt: string;
  /** True when this is an off-season training plan with no fight date */
  isOffSeason?: boolean;
  offSeasonGoal?: OffSeasonGoal;
}

export interface TrainingWeek {
  weekNumber: number;
  startDate: string;
  endDate: string;
  phase: 'Base Building' | 'Strength & Conditioning' | 'Fight Specific' | 'Peak' | 'Taper'
       | 'Foundation' | 'Development' | 'Performance' | 'Active Recovery';
  focus: string;
  intensity: 'Low' | 'Medium' | 'High' | 'Very High';
  days: TrainingDay[];
  weeklyGoals: string[];
}

export type SessionType = 'conditioning' | 'skill' | 'sparring' | 'strength' | 'recovery' | 'rest';

export interface TrainingSession {
  type: SessionType;
  title: string;
  duration: number;
  description: string;
  notes?: string;
  /** Live rounds prescribed. Sparring only. */
  rounds?: number;
  /** Length of each of those rounds, in minutes. */
  roundMinutes?: number;
}

export interface TrainingDay {
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
  label: string;
  sessions: TrainingSession[];
  isRestDay: boolean;
  /** Set only in fight week: the bout itself, and the days after it. */
  marker?: 'fight-day' | 'post-fight';
}

export interface WorkoutLog {
  id: string;
  campId: string;
  date: string;
  weekNumber: number;
  dayLabel: string;
  sessionType: SessionType;
  title: string;
  duration: number;
  rpe: number; // Rate of Perceived Exertion 1-10
  notes: string;
  completed: boolean;
  createdAt: string;
  mep?: number; // MyZone Effort Points earned during session
  /** Active calories (kcal), typed or an accepted estimate. Undefined = not tracked. */
  energyKcal?: number;
}

export interface SparringLog {
  id: string;
  campId: string;
  date: string;
  weekNumber: number;
  rounds: number;
  roundDuration: number;
  partnerName: string;
  partnerLevel: string;
  focus: string;
  performance: 1 | 2 | 3 | 4 | 5;
  notes: string;
  createdAt: string;
}

export interface ConditioningTest {
  id: string;
  campId: string;
  date: string;
  weekNumber: number;
  testType: string;
  value: number;
  unit: string;
  notes: string;
  createdAt: string;
}

export interface WeightEntry {
  id: string;
  campId: string;
  date: string;
  weight: number;
  notes: string;
  createdAt: string;
  /**
   * This entry is the fight's official weigh-in, not a training weigh-in.
   *
   * The fighter tells us; nothing infers it. Whether the cut is *over* cannot be
   * derived from the number and the calendar — being at target four days out is
   * a fighter holding weight, and treating it as a completed cut is how the app
   * would come to recommend refuelling before the scale. See `cutPhase`.
   */
  officialWeighIn?: boolean;
}

/**
 * One shape for macros across the app and the nutrition library, so a recipe's
 * total and a logged meal's total are the same kind of thing.
 */
export type MacroEntry = Macros;

export interface FighterProfile {
  id: string;
  name: string;
  age: number;
  sport: Sport;
  weightClass: WeightClass;
  experienceLevel: ExperienceLevel;
  role: UserRole;
  gym?: string;
  record?: string;
  avatar?: string;
  createdAt: string;
  macroTargets?: MacroEntry;
  maxHR?: number;   // override for 220-age estimate
  mepTarget?: number; // daily MyZone Effort Points target
  /** Learned weights applied to the NEXT camp's generator + readiness scoring. */
  factorWeights?: CampFactorWeights;
}

// ─── Post-Fight Results & Breakdown ──────────────────────────────────────

export type FightOutcome = 'win' | 'loss' | 'draw' | 'no-contest';

export type FightMethod =
  | 'KO'
  | 'TKO'
  | 'Submission'
  | 'Unanimous Decision'
  | 'Split Decision'
  | 'Majority Decision'
  | 'DQ'
  | 'Technical Decision';

export type DamageLevel = 'none' | 'light' | 'moderate' | 'heavy';

export interface FightRound {
  roundNumber: number;
  /** Self-assessed performance in this round (1 = bad, 5 = dominant) */
  selfScore: 1 | 2 | 3 | 4 | 5;
  /** Pressure felt from opponent (1 = none, 5 = overwhelming) */
  opponentPressure: 1 | 2 | 3 | 4 | 5;
  /** Cardio felt in the round (1 = gassed, 5 = felt strong) */
  cardio: 1 | 2 | 3 | 4 | 5;
  damageDealt: DamageLevel;
  damageTaken: DamageLevel;
  workedWell: string;
  didntWork: string;
  cornerAdjustment?: string;
}

export interface FightResult {
  id: string;
  campId: string;
  fighterId: string;
  fightDate: string;
  opponent: string;
  outcome: FightOutcome;
  method: FightMethod;
  /** 1-indexed. Undefined means went the distance. */
  roundStopped?: number;
  totalRounds: number;
  rounds: FightRound[];
  weighInWeight?: number;
  fightNightWeight?: number;
  /** 1–5. How closely did the fighter stick to the camp gameplan? */
  stylePlanFollowed: 1 | 2 | 3 | 4 | 5;
  overallNotes: string;
  lessons: string;
  /** Snapshot of readiness score the day before the fight, so it can't drift. */
  readinessAtFight?: number;
  createdAt: string;
}

/** Per-fighter overrides that feed campGenerator + readiness for the next camp. */
export interface CampFactorWeights {
  weightCut: number;       // default 20
  trainingVolume: number;  // default 25
  sessionQuality: number;  // default 15
  sparring: number;        // default 20
  conditioning: number;    // default 10
  nutrition: number;       // default 10
  /** Override to bias peak-phase sparring rounds. */
  sparringRoundsTarget?: number;
  conditioningFocus?: 'anaerobic' | 'aerobic' | 'mixed';
  strengthEmphasis?: 'low' | 'normal' | 'high';
  updatedAt: string;
  derivedFromFightId: string;
}

/** Default weights for the six scored factors. Sum = 100. */
export const DEFAULT_FACTOR_WEIGHTS = {
  weightCut: 20,
  trainingVolume: 25,
  sessionQuality: 15,
  sparring: 20,
  conditioning: 10,
  nutrition: 10,
} as const satisfies Record<'weightCut' | 'trainingVolume' | 'sessionQuality' | 'sparring' | 'conditioning' | 'nutrition', number>;

export type CoachNoteCategory = 'technique' | 'conditioning' | 'mental' | 'nutrition' | 'general';

export interface CoachNote {
  id: string;
  coachId: string;
  coachName: string;
  fighterId: string;
  campId: string;
  category: CoachNoteCategory;
  content: string;
  createdAt: string;
}

export interface GamePlan {
  campId: string;
  opponentName?: string;
  opponentStance?: 'Orthodox' | 'Southpaw' | 'Switch';
  opponentHeight?: string;
  opponentReach?: string;
  styleNotes: string;
  earlyRoundPlan: string;
  midRoundPlan: string;
  lateRoundPlan: string;
  keyTechniques: string;
  thingsToAvoid: string;
  cornerInstructions: string;
  updatedAt: string;
}

/** One thing eaten, with its macros frozen at the moment it was logged. */
export interface MealItem {
  id: string;
  /** Absent when the item was typed in by hand rather than picked from the library. */
  foodId?: string;
  /**
   * Denormalized on purpose. A food removed or renamed in the library must not
   * silently rewrite what someone recorded eating six weeks ago.
   */
  name: string;
  servings: number;
  unit: ServingUnit;
  /**
   * A SNAPSHOT, not a lookup. Corrections to the food database change what the
   * generator suggests from now on; they do not revise history.
   */
  macros: MacroEntry;
}

export type MealSource = 'manual' | 'recipe' | 'generated' | 'imported';

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm, local
  mealSlot: LoggedMealSlot;
  items: MealItem[];
  /** Derived from `items` by `buildMealEntry`. Never edited directly. */
  totals: MacroEntry;
  source: MealSource;
  /** Set when the entry came from a library recipe. */
  recipeId?: string;
}

/**
 * A day's nutrition.
 *
 * There is deliberately no day-level `macros` field. There used to be, and the
 * generator's save handler wrote the generated meal's totals into it while the
 * reducer merged the incoming log over the existing one — so logging breakfast
 * and then saving a generated lunch replaced breakfast. Day totals are now
 * derived from `meals` by `deriveDayTotals`, which makes that overwrite
 * unrepresentable rather than merely avoided.
 */
export interface NutritionLog {
  id: string;
  campId: string;
  date: string; // YYYY-MM-DD
  waterOz: number;
  mealRatings: {
    breakfast?: 'good' | 'ok' | 'poor';
    lunch?: 'good' | 'ok' | 'poor';
    dinner?: 'good' | 'ok' | 'poor';
  };
  meals: MealEntry[];
  notes: string;
  createdAt: string;
}

// ─── Fitness Tracker / HRV ───────────────────────────────────────────────

/**
 * Where a reading came from. `camera` is a seated SmartSpectra check measured
 * from the front camera — a different context from overnight wearable HRV, so
 * baselines are always compared within one source (see `compareHRVToBaseline`).
 *
 * `hrv_entries.source` is unconstrained text, so adding a value here needs no
 * migration.
 */
export type HRVSource = 'bluetooth' | 'apple_health' | 'fitbit' | 'garmin' | 'whoop' | 'polar_flow' | 'manual' | 'camera';

export interface HRVEntry {
  id: string;
  campId: string;
  date: string; // YYYY-MM-DD
  rmssd: number; // ms — the gold-standard HRV metric
  restingHR?: number; // bpm
  source: HRVSource;
  notes?: string;
  createdAt: string;
}

export interface FitbitConfig {
  clientId: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string; // ISO
  userId?: string;
  lastSync?: string; // ISO
}

// ─── Subscription ────────────────────────────────────────────────────────

export type SubscriptionTier = 'free' | 'fighter_pro' | 'coach_pro';

export interface SubscriptionState {
  tier: SubscriptionTier;
  /** ISO date string when the sub expires; null = free forever */
  expiresAt: string | null;
  source: 'none' | 'stripe_payment_link' | 'stripe_jwt' | 'revenuecat' | 'comp' | 'stripe_server' | 'revenuecat_server';
}

// ─── Timer ───────────────────────────────────────────────────────────────

export interface CustomTimerPreset {
  id: string;
  label: string;
  rounds: number;
  workSec: number;
  restSec: number;
  createdAt: string;
}

// ─── Gamification ─────────────────────────────────────────────────────────

export type BeltTier = 'white' | 'blue' | 'purple' | 'brown' | 'black';

export interface BeltProgress {
  current: BeltTier;
  workoutCount: number;
  /** wins + 0.5 * camps completed without a logged win */
  effectiveWinCredit: number;
  nextTier: BeltTier | null;
  /** 0-100 progress toward the next belt (whichever path is closer). */
  progressPct: number;
  workoutsToNext: number | null;
  winsToNext: number | null;
  /** ISO timestamp the user first crossed each tier. Preserved on downgrade. */
  achievedAt: Partial<Record<BeltTier, string>>;
}

export interface StreakState {
  current: number;
  best: number;
  /** YYYY-MM-DD of the most recent workout. */
  lastWorkoutDate: string | null;
  /** Full ISO datetime of the most recent workout. Drives the 48h rule. */
  lastWorkoutAt: string | null;
  /** True when 24h ≤ hoursSinceLast ≤ 48h — streak is about to expire. */
  atRisk: boolean;
  /** True when last workout was more than 48h ago. */
  expired: boolean;
}

export interface Achievement {
  id: string;
  unlockedAt: string;
}

export type ChallengeMetric =
  | 'workouts'
  | 'sparring_sessions'
  | 'weekly_mep'
  | 'workout_minutes'
  | 'high_rpe_sessions';

export interface WeeklyChallenge {
  id: string;
  /** ISO date of the Monday of the week this challenge belongs to. */
  weekKey: string;
  templateId: string;
  title: string;
  metric: ChallengeMetric;
  target: number;
  progress: number;
  completed: boolean;
  xpReward: number;
}

export type PRType =
  | 'longest_workout'
  | 'highest_weekly_mep'
  | 'most_workouts_week'
  | 'highest_rpe';

export interface PersonalRecord {
  type: PRType;
  value: number;
  achievedAt: string;
  previousValue: number | null;
  sourceLogId?: string;
}

export type CelebrationKind =
  | 'belt'
  | 'achievement'
  | 'pr'
  | 'streak_milestone'
  | 'challenge_complete';

export interface CelebrationEvent {
  id: string;
  kind: CelebrationKind;
  /** Display title for the toast. */
  title: string;
  /** Subtitle / description. */
  subtitle: string;
  /** Lucide icon name. */
  icon: string;
  ts: string;
  /**
   * Structured facts for the share card, when the source has them.
   *
   * The toast only ever shows `title`/`subtitle`, but the card lays out a
   * headline, a descriptor, a figure and its unit as separate elements — and
   * a PR knows all four before they are flattened into "New PR: Most workouts
   * in a week" / "5 sessions (was 4)". Passing them through beats parsing the
   * sentences back apart at the point of drawing.
   */
  share?: {
    headline?: string;
    descriptor?: string;
    statValue?: string;
    statLabel?: string;
    footnote?: string;
  };
}

// ─── Training Library ─────────────────────────────────────────────────────

/**
 * Coach/fighter adjustments layered on a library item's default prescription.
 * Only the fields actually changed are stored, so a library update still flows
 * through to anything the user didn't override.
 */
export interface LibraryPrescriptionOverride {
  sets?: number;
  reps?: number;
  rounds?: number;
  workSeconds?: number;
  restSeconds?: number;
  distanceMeters?: number;
  load?: string;
  targetRpe?: number;
  notes?: string;
}

/** A library item queued into a training session. */
export interface LibrarySessionEntry {
  id: string;
  /** Id of the item in the library (see src/data/library). */
  itemId: string;
  /** YYYY-MM-DD the entry is planned for. */
  date: string;
  override: LibraryPrescriptionOverride;
  addedAt: string;
}

/** How much the movement hurt — distinct from how hard it was. */
export type DiscomfortLevel = 0 | 1 | 2 | 3;

/**
 * What actually happened on one library item.
 *
 * Kept separate from WorkoutLog on purpose: a WorkoutLog is the session (and
 * feeds streaks, belts, PRs and Apple Health), while this is the per-item
 * detail underneath it. `workoutLogId` links the two when they were logged
 * together.
 */
export interface LibraryResult {
  id: string;
  itemId: string;
  /** YYYY-MM-DD */
  date: string;
  campId?: string;
  /** What was actually completed, e.g. '4 × 5 @ 275 lb' or '6 rounds'. */
  actualWork: string;
  /** 1–10. */
  rpe: number;
  discomfort: DiscomfortLevel;
  /** 1–5 self-rated technical quality. */
  technicalConfidence: 1 | 2 | 3 | 4 | 5;
  notes: string;
  workoutLogId?: string;
  createdAt: string;
}

export interface LibraryState {
  /** Library item ids the user starred. */
  favorites: string[];
  queue: LibrarySessionEntry[];
  results: LibraryResult[];
}

/**
 * Every screen the shell can render.
 *
 * Lives here rather than in App.tsx because `utils/homeLayout.ts` names a view
 * per pinnable tool, and a registry that pointed at a view id App had never
 * heard of would fail at tap time rather than at compile time.
 */
export type View =
  | 'dashboard' | 'planner' | 'log' | 'timer' | 'weight' | 'progress' | 'fighters'
  | 'more' | 'settings' | 'gameplan' | 'nutrition' | 'aiinsights' | 'health'
  | 'readiness' | 'trackers' | 'workout-library' | 'meal-library' | 'fight-log'
  | 'fight-breakdown' | 'camp-history' | 'achievements' | 'corner';

export interface DashboardPrefs {
  progressWidgetCollapsed: boolean;
  /**
   * Legacy hide flag for the belt/streak widget.
   *
   * Superseded by `pinnedCards`: the widget is now the `belt-streak` card, and
   * pinning is the one control for whether it shows. Still read once, by
   * `initialPins`, to carry an existing "I hid this" choice across the upgrade
   * — and still written by older builds on other devices, which is why it is
   * left in place rather than deleted.
   */
  progressWidgetHidden: boolean;
  /** Display/input unit for body weight. Stored data stays lbs; this only
   *  converts at the UI edge (see utils/units.ts). Default: lbs. */
  weightUnit?: 'lbs' | 'kg';
  /**
   * Home layout — ids from `utils/homeLayout.ts`, in render order.
   *
   * Membership is the pin state and array position is the order, so a pin set
   * and a separate order map cannot disagree. `undefined` means "never
   * customised" and resolves to the defaults; `[]` means the fighter unpinned
   * everything and must stay empty. Never read raw — `resolvePinned` drops ids
   * whose item no longer exists or does not belong to the current mode.
   */
  pinnedCards?: string[];
  pinnedTools?: string[];
}

export interface GamificationState {
  belt: BeltProgress;
  streak: StreakState;
  achievements: Achievement[];
  challenges: WeeklyChallenge[];
  personalRecords: Partial<Record<PRType, PersonalRecord>>;
  totalXp: number;
  pendingCelebrations: CelebrationEvent[];
  lastEvaluatedAt: string | null;
}

// ─── Corner Mode ──────────────────────────────────────────────────────────

/**
 * One round as scored live from the corner.
 *
 * Every field is optional, unlike `FightRound`. A corner has sixty seconds
 * between rounds, a mouthpiece in one hand and a water bottle in the other —
 * whatever gets tapped is a bonus, and a partly-scored round must never block
 * saving the fight. `cornerRoundsToFightRounds` fills the gaps with the same
 * neutral defaults the post-fight form uses.
 */
export interface CornerRound {
  roundNumber: number;
  selfScore?: 1 | 2 | 3 | 4 | 5;
  opponentPressure?: 1 | 2 | 3 | 4 | 5;
  cardio?: 1 | 2 | 3 | 4 | 5;
  damageDealt?: DamageLevel;
  damageTaken?: DamageLevel;
  /** What the corner called for going into the next round. */
  cornerAdjustment?: string;
}

/**
 * A live fight scored from the corner.
 *
 * The point of capturing this at all is that `FightResult` is currently filled
 * in from memory, hours or days later — and the per-round damage, pressure and
 * cardio numbers are exactly the ones memory is worst at. `factorTuner` learns
 * the fighter's readiness weights from those numbers, so improving them
 * improves every future camp.
 *
 * Synced as `camps.corner_sessions`, with `campId` stripped — the row it is
 * stored on already says which camp it belongs to, and a local camp id means
 * nothing on the device that pulls it back. It lives on the camp rather than in
 * a table of its own so a reinstall restores a fighter's corner-scored fights
 * with the camp they belong to.
 */
export interface CornerSession {
  id: string;
  campId: string;
  startedAt: string;
  /** Scheduled rounds. The fight can stop early; `rounds` records what happened. */
  totalRounds: number;
  roundSeconds: number;
  restSeconds: number;
  rounds: CornerRound[];
  /** Set when the corner ends the fight, by stoppage or by the final bell. */
  completedAt?: string;
  /** True once its data has been carried into a saved FightResult. */
  consumed?: boolean;
}

// ─── Adaptive camp ────────────────────────────────────────────────────────

/**
 * How an accepted adaptation changes a week.
 *
 * - `recovery` — hard sessions become technical/aerobic work. The week keeps
 *   every slot; only what happens in them changes.
 * - `deload`   — the same sessions at reduced volume.
 * - `intensify`— more volume, when readiness and HRV both say there is room.
 */
export type AdaptationKind = 'recovery' | 'deload' | 'intensify';

/**
 * An adaptation the fighter or their coach accepted.
 *
 * Stored rather than derived: recomputing the plan from today's readiness would
 * make the schedule flicker as data arrives, and would re-score finished camps
 * against a plan that never existed. See `utils/adaptiveCamp.ts`.
 *
 * Synced as `camps.adaptations`, with `campId` stripped (the row says which
 * camp). Storing it on the camp rather than in its own table is what makes a
 * linked coach see it: the coach's `select('*')` on camps already returns it,
 * under the policy that already governs the camp. Before it synced, a coach saw
 * the plan as generated — so a fighter who accepted a deload looked like one who
 * had skipped the sessions. Adherence was never affected either way, because an
 * adaptation does not change the number of sessions in a week.
 */
export interface CampAdaptation {
  id: string;
  campId: string;
  /** The camp week this applies to. One adaptation applies per week. */
  weekNumber: number;
  kind: AdaptationKind;
  /** Why it was offered, in the words the fighter was shown. */
  reasons: string[];
  /** The signal values at the moment it was accepted, for the audit trail. */
  signals: {
    readiness: number | null;
    readinessConfidence: 'low' | 'medium' | 'high';
    hrvDeltaPct: number | null;
    weekAdherencePct: number | null;
    avgRpe7d: number | null;
    sessions7d: number;
  };
  createdAt: string;
}

// ─── Saved AI analyses ────────────────────────────────────────────────────

/** Which generator produced an analysis. */
export type AiAnalysisKind = 'insights' | 'post-fight';

/**
 * A completed AI analysis, kept so leaving the screen doesn't destroy output
 * the subscription just paid to generate.
 *
 * Synced as `user_state.ai_analyses` — the fighter's own row, which no coach
 * can read. Per-user rather than per-camp because a post-fight analysis hangs
 * off a fight result, not a camp; the subject id is rewritten to its cloud uuid
 * on the way out and back to a local id on the way in, so the key still names
 * something on a second device.
 */
export interface AiAnalysis {
  kind: AiAnalysisKind;
  /** Camp id for `insights`, fight-result id for `post-fight`. */
  subjectId: string;
  content: string;
  generatedAt: string;
}

/** Key: `${kind}:${subjectId}` — see `aiAnalysisKey()` in utils/storage. */
export type AiAnalyses = Record<string, AiAnalysis>;

// ─── App State ────────────────────────────────────────────────────────────

export interface AppState {
  currentUser: FighterProfile | null;
  activeCamp: FightCamp | null;
  camps: FightCamp[];
  trainingSchedule: TrainingWeek[];
  workoutLogs: WorkoutLog[];
  sparringLogs: SparringLog[];
  conditioningTests: ConditioningTest[];
  weightEntries: WeightEntry[];
  fighters: FighterProfile[];
  coaches: FighterProfile[];
  /** Key: `${campId}-${weekNum}-${dayOfWeek}-${sessionIndex}` */
  completedSessions: Record<string, boolean>;
  /** Key: `${campId}-${weekNum}-${dayOfWeek}` — true = user marked day as rest */
  dayOverrides: Record<string, boolean>;
  /** Key: campId */
  gamePlans: Record<string, GamePlan>;
  nutritionLogs: NutritionLog[];
  coachNotes: CoachNote[];
  subscription: SubscriptionState;
  hrvEntries: HRVEntry[];
  fitbitConfig?: FitbitConfig;
  fightResults: FightResult[];
  gamification?: GamificationState;
  dashboardPrefs?: DashboardPrefs;
  /** Saved AI analyses, keyed by `${kind}:${subjectId}`. */
  aiAnalyses?: AiAnalyses;
  /** Accepted schedule adaptations — see CampAdaptation. */
  campAdaptations?: CampAdaptation[];
  /** Adaptation keys the fighter dismissed, so the same card cannot re-nag. */
  dismissedAdaptations?: string[];
  /** Fights scored live from the corner — see CornerSession. */
  cornerSessions?: CornerSession[];
  /**
   * Training-library favourites, session queue and per-item results.
   * Device-local: `pushState` has no table for it, so it persists through
   * localStorage but does not travel with cloud sync yet.
   */
  library?: LibraryState;
}
