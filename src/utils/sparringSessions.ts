import { parseISO } from 'date-fns';
import type { AppState, SparringLog, TrainingSession, WorkoutLog } from '../types';
import { sessionKey } from './adherence';

/**
 * One date per sparring session, wherever it was logged.
 *
 * "Log this session" on a scheduled sparring day records a workout, while the
 * Sparring tab records a sparring log — and only the second used to count. A
 * fighter who logged every spar from the plan was told they had not sparred.
 *
 * A day with a sparring log uses those alone: the workout beside it is the same
 * session recorded twice, not a second one.
 */
export function sparringSessionDates(
  workouts: Pick<WorkoutLog, 'date' | 'sessionType'>[],
  sparring: Pick<SparringLog, 'date'>[],
): string[] {
  const logged = new Set(sparring.map(l => l.date));
  return [
    ...sparring.map(l => l.date),
    ...workouts.filter(l => l.sessionType === 'sparring' && !logged.has(l.date)).map(l => l.date),
  ];
}

/** A scheduled sparring session still waiting to be logged. */
export interface ScheduledSparring {
  key: string;
  session: TrainingSession;
}

/**
 * The first unticked sparring session on the plan for a date, if there is one.
 *
 * Lets a session logged from the Sparring tab tick off the plan the same way
 * one opened from the plan does.
 */
export function scheduledSparringOn(
  state: Pick<AppState, 'activeCamp' | 'trainingSchedule' | 'completedSessions' | 'dayOverrides'>,
  date: string,
): ScheduledSparring | null {
  const { activeCamp, trainingSchedule, completedSessions, dayOverrides } = state;
  if (!activeCamp) return null;
  // Matched on the week's own dates: `getWeekNumberForDate` clamps, so a date
  // outside the camp would otherwise match its first or last week.
  const week = trainingSchedule.find(w => date >= w.startDate && date <= w.endDate);
  const day = week?.days.find(d => d.dayOfWeek === parseISO(date).getDay());
  if (!week || !day || day.isRestDay) return null;
  if (dayOverrides[`${activeCamp.id}-${week.weekNumber}-${day.dayOfWeek}`]) return null;
  for (const [index, session] of day.sessions.entries()) {
    const key = sessionKey(activeCamp.id, week.weekNumber, day.dayOfWeek, index);
    if (session.type === 'sparring' && !completedSessions[key]) return { key, session };
  }
  return null;
}

/**
 * True when a workout and a sparring log are two halves of one saved session.
 *
 * The shared timestamp is the link. It survives cloud sync, where local ids are
 * reissued on each device, and needs no new column.
 */
export function isSameSparringSession(workout: WorkoutLog, sparring: SparringLog): boolean {
  return workout.sessionType === 'sparring'
    && workout.campId === sparring.campId
    && workout.date === sparring.date
    && Date.parse(workout.createdAt) === Date.parse(sparring.createdAt);
}
