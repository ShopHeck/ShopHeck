import type { AppState, ChallengeMetric, TrainingWeek, WeeklyChallenge } from '../../types';
import { sparringSessionDates } from '../sparringSessions';

interface ChallengeTemplate {
  id: string;
  title: string;
  metric: ChallengeMetric;
  target: number;
  xpReward: number;
}

export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  { id: 'workouts_4',  title: 'Log 4 workouts this week',      metric: 'workouts',          target: 4,   xpReward: 50 },
  { id: 'workouts_6',  title: 'Log 6 workouts this week',      metric: 'workouts',          target: 6,   xpReward: 80 },
  { id: 'sparring_2',  title: 'Spar 2 sessions this week',     metric: 'sparring_sessions', target: 2,   xpReward: 60 },
  { id: 'sparring_3',  title: 'Spar 3 sessions this week',     metric: 'sparring_sessions', target: 3,   xpReward: 90 },
  { id: 'mep_600',     title: 'Hit 600 MEP this week',         metric: 'weekly_mep',        target: 600, xpReward: 70 },
  { id: 'mep_900',     title: 'Hit 900 MEP this week',         metric: 'weekly_mep',        target: 900, xpReward: 110 },
  { id: 'minutes_300', title: 'Train 300 minutes this week',   metric: 'workout_minutes',   target: 300, xpReward: 70 },
  { id: 'high_rpe_3',  title: 'Log 3 sessions at RPE 8+',      metric: 'high_rpe_sessions', target: 3,   xpReward: 80 },
];

/**
 * Swapped in for a taper or deload week, where the usual pool would pay a
 * fighter XP for doing exactly what the plan tells them not to.
 */
const LIGHT_WEEK_TEMPLATES: ChallengeTemplate[] = [
  { id: 'workouts_2',  title: 'Log 2 workouts this week',    metric: 'workouts',        target: 2,   xpReward: 30 },
  { id: 'workouts_3',  title: 'Log 3 workouts this week',    metric: 'workouts',        target: 3,   xpReward: 50 },
  { id: 'minutes_90',  title: 'Train 90 minutes this week',  metric: 'workout_minutes', target: 90,  xpReward: 40 },
];

/** Challenges the fighter's own plan for the week leaves room for. */
function poolForWeek(week: TrainingWeek | undefined): ChallengeTemplate[] {
  if (!week) return CHALLENGE_TEMPLATES;
  if (week.phase === 'Taper' || week.phase === 'Active Recovery') return LIGHT_WEEK_TEMPLATES;
  const sparring = week.days.reduce(
    (n, day) => n + (day.isRestDay ? 0 : day.sessions.filter(s => s.type === 'sparring').length), 0,
  );
  return CHALLENGE_TEMPLATES.filter(t => t.metric !== 'sparring_sessions' || t.target <= sparring);
}

/** Returns the YYYY-MM-DD of the Monday (local) for the week containing d. */
export function getWeekKey(d: Date): string {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  // getDay(): 0=Sun..6=Sat. Shift so Monday=0.
  const dayShift = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - dayShift);
  // Build the key from local parts — toISOString() would shift the date back
  // by a day for users east of UTC, mis-bucketing logs into the wrong week.
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const day = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** YYYY-MM-DD of the day after weekKey + 6 days (i.e. next week's Monday). */
function nextWeekKeyFor(weekKey: string): string {
  const d = new Date(weekKey + 'T00:00:00');
  d.setDate(d.getDate() + 7);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Cheap deterministic 32-bit hash from a string. */
function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function pickThree(seed: string, templates: ChallengeTemplate[]): ChallengeTemplate[] {
  const pool = [...templates];
  const picked: ChallengeTemplate[] = [];
  let h = hash(seed);
  while (picked.length < 3 && pool.length > 0) {
    const idx = h % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
    h = hash(seed + ':' + picked.length);
  }
  return picked;
}

/**
 * Rotate challenges if the week key has changed. Old (completed or stale)
 * challenges from prior weeks are kept in history so the achievement
 * "weekly_clean_sweep" can still detect a past completed week.
 */
export function rotateChallenges(
  currentWeekKey: string,
  prevChallenges: WeeklyChallenge[],
  seedSuffix: string,
  week?: TrainingWeek,
): WeeklyChallenge[] {
  const hasCurrent = prevChallenges.some(c => c.weekKey === currentWeekKey);
  if (hasCurrent) return prevChallenges;

  const picked = pickThree(currentWeekKey + ':' + seedSuffix, poolForWeek(week));
  const fresh: WeeklyChallenge[] = picked.map(t => ({
    id: `${currentWeekKey}-${t.id}`,
    weekKey: currentWeekKey,
    templateId: t.id,
    title: t.title,
    metric: t.metric,
    target: t.target,
    progress: 0,
    completed: false,
    xpReward: t.xpReward,
  }));

  // Keep prior weeks for history; cap at last 8 weeks to avoid unbounded growth.
  const past = prevChallenges
    .filter(c => c.weekKey !== currentWeekKey)
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey))
    .slice(0, 24); // ~8 weeks * 3 challenges

  return [...fresh, ...past];
}

/** Recompute progress for the active-week challenges from raw state. */
export function recomputeChallengeProgress(
  challenges: WeeklyChallenge[],
  state: AppState,
  currentWeekKey: string
): { challenges: WeeklyChallenge[]; newlyCompleted: WeeklyChallenge[] } {
  // String comparison on YYYY-MM-DD keys avoids the UTC/local mismatch from
  // `new Date('YYYY-MM-DD')` (UTC midnight) vs `new Date('YYYY-MM-DDT00:00:00')`
  // (local midnight). Log `date` fields are already local YYYY-MM-DD strings.
  const nextKey = nextWeekKeyFor(currentWeekKey);
  const inWeek = (d: string) => {
    const k = d.slice(0, 10);
    return k >= currentWeekKey && k < nextKey;
  };

  const weekWorkouts = state.workoutLogs.filter(l => inWeek(l.date));
  const weekSparring = sparringSessionDates(weekWorkouts, state.sparringLogs.filter(l => inWeek(l.date)));
  const weekMep = weekWorkouts.reduce((sum, l) => sum + (l.mep ?? 0), 0);
  const weekMinutes = weekWorkouts.reduce((sum, l) => sum + l.duration, 0);
  const highRpeCount = weekWorkouts.filter(l => l.rpe >= 8).length;

  function metricValue(m: ChallengeMetric): number {
    switch (m) {
      case 'workouts':          return weekWorkouts.length;
      case 'sparring_sessions': return weekSparring.length;
      case 'weekly_mep':        return weekMep;
      case 'workout_minutes':   return weekMinutes;
      case 'high_rpe_sessions': return highRpeCount;
      // A corrupt/unknown metric (e.g. from a future build's synced data) must
      // not yield undefined → NaN% in the progress UI.
      default:                  return 0;
    }
  }

  const newlyCompleted: WeeklyChallenge[] = [];

  const updated = challenges.map(c => {
    if (c.weekKey !== currentWeekKey) return c; // freeze past weeks
    const progress = metricValue(c.metric);
    const wasComplete = c.completed;
    const completed = wasComplete || progress >= c.target;
    const next = { ...c, progress, completed };
    if (!wasComplete && completed) newlyCompleted.push(next);
    return next;
  });

  return { challenges: updated, newlyCompleted };
}
