import type { LogPrefill } from '../App';
import type { TrainingSession } from '../types';

/**
 * What the logger opens with for a session on the plan.
 *
 * One definition for Home and the planner, so a prescription detail carried by
 * one (sparring rounds, most recently) cannot go missing from the other.
 */
export function logPrefillForSession(session: TrainingSession, key: string): LogPrefill {
  return {
    sessionType: session.type === 'rest' ? 'recovery' : session.type,
    title: session.title,
    duration: session.duration,
    sessionKey: key,
    ...(session.rounds !== undefined ? { rounds: session.rounds } : {}),
    ...(session.roundMinutes !== undefined ? { roundMinutes: session.roundMinutes } : {}),
  };
}
