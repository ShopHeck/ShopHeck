import type { SparringLog, WorkoutLog } from '../types';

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
