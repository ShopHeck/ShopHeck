import { Flame, Target, Zap, Activity, Clock, Star } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SESSION_COLORS } from './designTokens';
import type { SessionType, TrainingDay } from '../types';

export { SESSION_COLORS };

/**
 * Session type → icon.
 *
 * Paired with SESSION_COLORS so the two cannot drift. Before this, Dashboard,
 * WeeklyPlanner and the training log each carried their own mapping — a
 * five-way ternary in one, a config record in another — and they had already
 * diverged on which icon meant "strength".
 *
 * Typed as a total Record, so adding a session type is a compile error here
 * rather than a silently missing icon on three screens.
 */
export const SESSION_ICONS: Record<SessionType, LucideIcon> = {
  conditioning: Flame,
  skill: Target,
  sparring: Zap,
  strength: Activity,
  recovery: Clock,
  rest: Star,
};

export const SESSION_LABELS: Record<SessionType, string> = {
  conditioning: 'Conditioning',
  skill: 'Skill',
  sparring: 'Sparring',
  strength: 'Strength',
  recovery: 'Recovery',
  rest: 'Rest',
};

/** Copy for a day with no training, shared by the planner and the Today card. */
export function restCopy(marker?: TrainingDay['marker']): { emoji: string; title: string; body: string } {
  if (marker === 'fight-day') {
    return { emoji: '🥊', title: 'Fight Day', body: 'No training today. Trust the camp, eat what you know, and warm up on your own schedule.' };
  }
  if (marker === 'post-fight') {
    return { emoji: '🧘', title: 'Recover', body: 'The fight is done. Rest, hydrate, and get checked out before you train again.' };
  }
  return { emoji: '🧘', title: 'Rest Day', body: 'Recovery is training too. Sleep well, eat well.' };
}
