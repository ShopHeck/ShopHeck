import { addDays, format, parseISO } from 'date-fns';
import type { AppState, TrainingWeek } from '../types';
import { generateTrainingCamp } from './campGenerator';

/**
 * Schedule adherence — one definition, one semantic.
 *
 * This used to be computed independently in six places, and they did not agree:
 *
 *   - WeeklyPlanner / ProgressCharts / AIInsights built the session keys from
 *     non-rest days and counted ticks against them (correct, but duplicated
 *     three times).
 *   - Dashboard and OffSeasonDashboard counted "done" with a PREFIX SCAN over
 *     completedSessions, which also counts ticks whose session no longer exists
 *     — the schedule is regenerated on every camp edit, so shrinking a week
 *     leaves orphaned `true` entries behind and the dashboard could render
 *     "7/5 sessions". OffSeasonDashboard additionally excluded `type === 'rest'`
 *     sessions from the planned count while the key builder still numbered them,
 *     so its denominator was too small on top of that.
 *   - campKpis measured something else entirely — LOGGED WORKOUTS against a
 *     `campWeeks * 4.5` estimate — while every label rendering it (and its own
 *     docstring) called it "schedule adherence".
 *
 * Everything now goes through here: ticked sessions ÷ sessions the schedule
 * actually defines, counted only over keys the current schedule generates.
 */

/**
 * The canonical completed-session key.
 *
 * MUST stay identical to the key WeeklyPlanner dispatches on TOGGLE_SESSION —
 * it is the persisted identity of a tick, so changing the shape silently
 * orphans every existing one.
 */
export function sessionKey(
  campId: string,
  weekNumber: number,
  dayOfWeek: number,
  sessionIndex: number,
): string {
  return `${campId}-${weekNumber}-${dayOfWeek}-${sessionIndex}`;
}

/**
 * Every session key one scheduled week defines.
 *
 * Rest DAYS contribute nothing. A session inside a working day is counted even
 * if its own type is 'rest' (an active-recovery slot), because the key builder
 * indexes the full `day.sessions` array — excluding it here would make the
 * denominator disagree with the keys the planner actually ticks.
 */
export function weekSessionKeys(campId: string, week: TrainingWeek): string[] {
  return week.days.flatMap(day =>
    day.isRestDay
      ? []
      : day.sessions.map((_, index) => sessionKey(campId, week.weekNumber, day.dayOfWeek, index)),
  );
}

export interface Adherence {
  /** Sessions ticked complete. Never exceeds `planned`. */
  done: number;
  /** Sessions the schedule defines. */
  planned: number;
  /**
   * 0–100, rounded. `null` when nothing is planned — "no schedule to measure
   * against" is not the same as "0% adherence", and callers that drive advice
   * or weighting must be able to tell them apart.
   */
  pct: number | null;
}

function score(completedSessions: Record<string, boolean>, keys: string[]): Adherence {
  const planned = keys.length;
  // Counting only keys the CURRENT schedule generates is what keeps `done`
  // bounded by `planned` — a stale tick from a longer previous schedule has no
  // key here and simply does not count.
  const done = keys.filter(key => completedSessions[key]).length;
  return {
    done,
    planned,
    pct: planned > 0 ? Math.round((done / planned) * 100) : null,
  };
}

/** Adherence for a single scheduled week. */
export function weekAdherence(
  completedSessions: Record<string, boolean>,
  campId: string,
  week: TrainingWeek | undefined,
): Adherence {
  if (!week) return { done: 0, planned: 0, pct: null };
  return score(completedSessions, weekSessionKeys(campId, week));
}

export interface AdherenceWindow {
  /** Evaluation moment. Unticked sessions from this day on are not yet due. */
  asOf?: Date;
  /** ISO timestamp the camp was created. Earlier unticked sessions were never due. */
  since?: string;
}

/**
 * Adherence across an entire schedule.
 *
 * Pass a window to measure only what has come due. Without one, a fighter who
 * has done everything asked of them reads 25% two weeks into an eight-week
 * camp, because the six weeks that have not happened yet count as missed. The
 * same goes for a short-notice camp, whose first weeks are already in the past
 * on the day it is created.
 *
 * A ticked session always counts, whenever it was scheduled.
 */
export function scheduleAdherence(
  completedSessions: Record<string, boolean>,
  campId: string,
  schedule: TrainingWeek[],
  window: AdherenceWindow = {},
): Adherence {
  const until = window.asOf ? format(window.asOf, 'yyyy-MM-dd') : null;
  const from = window.since ? format(new Date(window.since), 'yyyy-MM-dd') : null;
  const keys = schedule.flatMap(week => {
    const monday = parseISO(week.startDate);
    return week.days.flatMap(day => {
      if (day.isRestDay) return [];
      const date = until || from
        ? format(addDays(monday, (day.dayOfWeek + 6) % 7), 'yyyy-MM-dd')
        : '';
      const due = (!until || date < until) && (!from || date >= from);
      return day.sessions
        .map((_, index) => sessionKey(campId, week.weekNumber, day.dayOfWeek, index))
        .filter(key => due || completedSessions[key]);
    });
  });
  return score(completedSessions, keys);
}

/** Per-week adherence across a whole schedule, for the progress charts. */
export function weeklyAdherenceSeries(
  completedSessions: Record<string, boolean>,
  campId: string,
  schedule: TrainingWeek[],
): (Adherence & { week: number })[] {
  return schedule.map(week => ({
    week: week.weekNumber,
    ...weekAdherence(completedSessions, campId, week),
  }));
}

/**
 * Adherence for any camp in the account, active or not.
 *
 * `state.trainingSchedule` only ever holds the ACTIVE camp's weeks, so scoring a
 * past camp (camp comparison, post-fight breakdown) has to rebuild its
 * schedule. generateTrainingCamp is pure and deterministic — the same function
 * and inputs the reducer uses — so the rebuilt weeks are the ones the fighter
 * was ticking against.
 */
export function campAdherence(state: AppState, campId: string, now: Date = new Date()): Adherence {
  const camp = state.camps.find(c => c.id === campId);
  if (!camp) return { done: 0, planned: 0, pct: null };

  const schedule = state.activeCamp?.id === campId && state.trainingSchedule.length > 0
    ? state.trainingSchedule
    : generateTrainingCamp(camp, state.currentUser?.factorWeights);

  // Camps that predate `campStartDate` gain a fight week the fighter was never
  // shown at the time; counting it would lower the score of finished camps.
  const scored = schedule.filter(week => week.weekNumber <= camp.campWeeks);
  return scheduleAdherence(state.completedSessions ?? {}, campId, scored, {
    asOf: now,
    since: camp.createdAt,
  });
}
