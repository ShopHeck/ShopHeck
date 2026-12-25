import { describe, expect, it } from 'vitest';
import { reducer } from '../src/context/AppContext';
import { createDefaultState, setSchedule } from '../src/utils/storage';
import { generateTrainingCamp, splitSparringRounds } from '../src/utils/campGenerator';
import { applyAdaptations } from '../src/utils/adaptiveCamp';
import { scheduledSparringOn } from '../src/utils/sparringSessions';
import { timerPrefillForSession } from '../src/utils/timerSession';
import { removedEntries } from '../src/utils/undo';
import type { Action } from '../src/context/AppContext';
import type { AppState, CampAdaptation, FightCamp, TrainingWeek } from '../src/types';

const camp: FightCamp = {
  id: 'c1', fighterId: 'f1', fightDate: '2027-03-06', opponent: 'X', weightClass: 'Lightweight',
  currentWeight: 160, targetWeight: 155, rounds: 3, roundDuration: 5, sport: 'MMA',
  experienceLevel: 'Amateur', campWeeks: 8, startDate: '2027-01-11', createdAt: '2027-01-01T00:00:00.000Z',
} as FightCamp;

const schedule = generateTrainingCamp(camp);
const base: AppState = setSchedule({ ...createDefaultState(), camps: [camp], activeCamp: camp }, schedule);
const sparOf = (w: TrainingWeek) => w.days.flatMap(d => d.sessions).filter(s => s.type === 'sparring');
const sparWeek = schedule.find(w => sparOf(w).length === 2)!;
const tuesday = sparWeek.days.find(d => d.dayOfWeek === 2)!;
const tuesdayDate = (() => {
  const [y, m, d] = sparWeek.startDate.split('-').map(Number);
  return `${y}-${String(m).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
})();

function logSparring(date = tuesdayDate, sessionKey?: string): Action {
  return {
    type: 'LOG_SPARRING',
    payload: {
      sparring: {
        campId: 'c1', date, weekNumber: 1, rounds: 5, roundDuration: 5, partnerName: 'Sam',
        partnerLevel: 'Similar', focus: '', performance: 4, notes: '',
      },
      workout: {
        campId: 'c1', date, weekNumber: 1, dayLabel: 'Tuesday', sessionType: 'sparring',
        title: 'Sparring', duration: 80, rpe: 8, notes: '', completed: true,
      },
      ...(sessionKey ? { sessionKey } : {}),
    },
  };
}

describe('sparring prescriptions', () => {
  it('shares the weekly total out instead of exceeding it', () => {
    for (let n = 0; n <= 20; n++) {
      const { tuesday: t, friday: f } = splitSparringRounds(n);
      expect(t + f).toBe(n);
      expect(f).not.toBe(1);
    }
  });

  it('schedules exactly the rounds the weekly goal asks for', () => {
    for (const week of schedule) {
      const goal = week.weeklyGoals.map(g => /(\d+) (?:rounds? of )?.*sparring/.exec(g)).find(Boolean);
      if (!goal) continue;
      expect(sparOf(week).reduce((n, s) => n + s.rounds!, 0)).toBe(Number(goal[1]));
    }
  });

  it('hands the timer the prescribed rounds at the camp round length', () => {
    for (const s of schedule.flatMap(sparOf)) {
      expect(timerPrefillForSession(s, camp)).toMatchObject({ rounds: s.rounds, workSec: 300 });
    }
  });

  it('cuts live rounds in a deload, and says so in the description', () => {
    const before = sparOf(sparWeek)[0];
    const after = sparOf(applyAdaptations([sparWeek], [
      { weekNumber: sparWeek.weekNumber, kind: 'deload', createdAt: '2027-01-01' } as CampAdaptation,
    ])[0])[0];
    expect(after.rounds!).toBeLessThan(before.rounds!);
    expect(after.description).toContain(`${after.rounds}×5min`);
  });
});

describe('logging a sparring session once', () => {
  const planned = scheduledSparringOn(base, tuesdayDate)!;

  it('finds the session waiting on the plan for that date only', () => {
    expect(planned.session).toBe(tuesday.sessions[0]);
    expect(scheduledSparringOn(base, sparWeek.startDate)).toBeNull();
    expect(scheduledSparringOn(base, '2020-01-07')).toBeNull();
    const rested = { ...base, dayOverrides: { [`c1-${sparWeek.weekNumber}-2`]: true } };
    expect(scheduledSparringOn(rested, tuesdayDate)).toBeNull();
  });

  it('records rounds, training time and the plan tick together', () => {
    const next = reducer(base, logSparring(tuesdayDate, planned.key));
    expect(next.sparringLogs).toHaveLength(1);
    expect(next.workoutLogs).toHaveLength(1);
    expect(next.completedSessions[planned.key]).toBe(true);
    expect(scheduledSparringOn(next, tuesdayDate)).toBeNull();
  });

  it('deletes both halves from either tab, and nothing else that day', () => {
    const other = reducer(base, {
      type: 'LOG_WORKOUT',
      payload: {
        campId: 'c1', date: tuesdayDate, weekNumber: 1, dayLabel: 'Tuesday', sessionType: 'sparring',
        title: 'Morning spar', duration: 30, rpe: 5, notes: '', completed: true,
      },
    });
    // Separate sessions are told apart by timestamp.
    const older = { ...other, workoutLogs: other.workoutLogs.map(w => ({ ...w, createdAt: '2027-01-01T08:00:00.000Z' })) };
    const both = reducer(older, logSparring());
    const viaSparring = reducer(both, { type: 'DELETE_SPARRING', payload: both.sparringLogs[0].id });
    const viaWorkout = reducer(both, {
      type: 'DELETE_WORKOUT', payload: both.workoutLogs.find(w => w.title === 'Sparring')!.id,
    });
    for (const s of [viaSparring, viaWorkout]) {
      expect(s.sparringLogs).toHaveLength(0);
      expect(s.workoutLogs.map(w => w.title)).toEqual(['Morning spar']);
    }
  });
});

describe('undoing a delete', () => {
  const logged = reducer(base, logSparring());
  const del: Action = { type: 'DELETE_SPARRING', payload: logged.sparringLogs[0].id };
  const deleted = reducer(logged, del);
  const removed = removedEntries(logged, deleted);
  const undone = reducer(deleted, { type: 'RESTORE_ENTRIES', payload: removed });

  it('brings back both halves, still linked', () => {
    expect(undone.sparringLogs[0]).toMatchObject({ rounds: 5, partnerName: 'Sam' });
    expect(undone.workoutLogs).toHaveLength(1);
    const again = reducer(undone, { type: 'DELETE_SPARRING', payload: undone.sparringLogs[0].id });
    expect(again.workoutLogs).toHaveLength(0);
  });

  it('uses new ids, because sync may have tombstoned the old rows', () => {
    expect(undone.sparringLogs[0].id).not.toBe(logged.sparringLogs[0].id);
    expect(undone.workoutLogs[0].id).not.toBe(logged.workoutLogs[0].id);
  });

  it('does not celebrate or pay out a second time', () => {
    expect(undone.gamification!.totalXp).toBe(logged.gamification!.totalXp);
    expect(undone.gamification!.pendingCelebrations).toHaveLength(deleted.gamification!.pendingCelebrations.length);
  });

  it('does not announce a restored best as a new record', () => {
    const log = (s: AppState, title: string, duration: number) => reducer(s, {
      type: 'LOG_WORKOUT',
      payload: {
        campId: 'c1', date: tuesdayDate, weekNumber: 1, dayLabel: 'Tuesday', sessionType: 'skill',
        title, duration, rpe: 5, notes: '', completed: true,
      },
    });
    const best = log(log(base, 'Short', 30), 'Long', 90);
    const gone = reducer(best, { type: 'DELETE_WORKOUT', payload: best.workoutLogs.find(w => w.title === 'Long')!.id });
    const back = reducer(gone, { type: 'RESTORE_ENTRIES', payload: removedEntries(best, gone) });
    const records = (s: AppState) => s.gamification!.pendingCelebrations.filter(c => c.kind === 'pr').length;
    expect(records(best)).toBeGreaterThan(0);
    expect(records(back)).toBe(records(gone));
  });

  it('keeps a weigh-in logged since, and drops entries whose camp has gone', () => {
    const weigh = (s: AppState, weight: number) => reducer(s, {
      type: 'LOG_WEIGHT', payload: { campId: 'c1', date: tuesdayDate, weight, notes: '' },
    });
    const w1 = weigh(base, 160);
    const gone = reducer(w1, { type: 'DELETE_WEIGHT', payload: w1.weightEntries[0].id });
    const payload = removedEntries(w1, gone);
    expect(reducer(gone, { type: 'RESTORE_ENTRIES', payload }).weightEntries.map(w => w.weight)).toEqual([160]);
    expect(reducer(weigh(gone, 158), { type: 'RESTORE_ENTRIES', payload }).weightEntries.map(w => w.weight)).toEqual([158]);
    const noCamp = reducer(gone, { type: 'DELETE_CAMP', payload: 'c1' });
    expect(reducer(noCamp, { type: 'RESTORE_ENTRIES', payload }).weightEntries).toEqual([]);
  });

  it('restores a deleted meal without touching the rest of the day', () => {
    const entry = { id: 'm1', date: tuesdayDate, time: '12:00', mealSlot: 'Lunch', source: 'manual', items: [], totals: { calories: 1, protein: 0, carbs: 0, fat: 0 } };
    const withMeal = reducer(base, { type: 'ADD_MEAL_ENTRY', payload: { campId: 'c1', entry } } as unknown as Action);
    const gone = reducer(withMeal, { type: 'DELETE_MEAL_ENTRY', payload: { campId: 'c1', date: tuesdayDate, entryId: 'm1' } });
    const back = reducer(gone, { type: 'RESTORE_ENTRIES', payload: removedEntries(withMeal, gone) });
    expect(back.nutritionLogs).toHaveLength(1);
    expect(back.nutritionLogs[0].meals.map(m => m.id)).toEqual(['m1']);
  });
});
