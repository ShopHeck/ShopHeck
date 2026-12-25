import type {
  AppState, ConditioningTest, GamificationState, HRVEntry, LibraryResult, MealEntry,
  SparringLog, WeightEntry, WorkoutLog,
} from '../types';
import { addMealEntry, generateId } from './storage';

/** What a delete took away, held just long enough to put back. */
export interface RemovedEntries {
  workoutLogs: WorkoutLog[];
  sparringLogs: SparringLog[];
  conditioningTests: ConditioningTest[];
  weightEntries: WeightEntry[];
  hrvEntries: HRVEntry[];
  libraryResults: LibraryResult[];
  meals: { campId: string; entry: MealEntry }[];
  /** Before the delete, so undoing cannot earn the same XP or toast twice. */
  gamification: GamificationState | undefined;
}

function missing<T extends { id: string }>(before: T[], after: T[]): T[] {
  const kept = new Set(after.map(x => x.id));
  return before.filter(x => !kept.has(x.id));
}

/** Diffs the state either side of a delete, so cascades are captured too. */
export function removedEntries(before: AppState, after: AppState): RemovedEntries {
  const mealsOf = (s: AppState) => s.nutritionLogs.flatMap(n =>
    (n.meals ?? []).map(entry => ({ id: entry.id, campId: n.campId, entry })));
  return {
    workoutLogs: missing(before.workoutLogs, after.workoutLogs),
    sparringLogs: missing(before.sparringLogs, after.sparringLogs),
    conditioningTests: missing(before.conditioningTests, after.conditioningTests),
    weightEntries: missing(before.weightEntries, after.weightEntries),
    hrvEntries: missing(before.hrvEntries ?? [], after.hrvEntries ?? []),
    libraryResults: missing(before.library?.results ?? [], after.library?.results ?? []),
    meals: missing(mealsOf(before), mealsOf(after)).map(({ campId, entry }) => ({ campId, entry })),
    gamification: before.gamification,
  };
}

/** Newest first, matching the order the add functions maintain. */
function putBack<T extends { id: string; createdAt: string }>(current: T[], removed: T[]): T[] {
  if (removed.length === 0) return current;
  // A fresh id, never the old one. Sync may already have tombstoned the old
  // row, and an upsert does not clear `deleted_at`, so reusing the id would
  // leave the entry on this phone and deleted everywhere else.
  const fresh = removed.map(x => ({ ...x, id: generateId() }));
  return [...current, ...fresh].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function restoreEntries(state: AppState, removed: RemovedEntries): AppState {
  const camps = new Set(state.camps.map(c => c.id));
  const inCamp = <T extends { campId: string }>(items: T[]) => items.filter(x => camps.has(x.campId));

  // One weigh-in per camp and date (see addWeightEntry): one logged since the
  // delete is the newer answer and wins.
  const weights = inCamp(removed.weightEntries).filter(
    r => !state.weightEntries.some(w => w.campId === r.campId && w.date === r.date),
  );
  const libraryResults = removed.libraryResults.filter(r => !r.campId || camps.has(r.campId));

  const restored: AppState = {
    ...state,
    workoutLogs: putBack(state.workoutLogs, inCamp(removed.workoutLogs)),
    sparringLogs: putBack(state.sparringLogs, inCamp(removed.sparringLogs)),
    conditioningTests: putBack(state.conditioningTests, inCamp(removed.conditioningTests)),
    weightEntries: putBack(state.weightEntries, weights),
    hrvEntries: putBack(state.hrvEntries ?? [], inCamp(removed.hrvEntries)),
    ...(libraryResults.length > 0 && state.library
      ? { library: { ...state.library, results: putBack(state.library.results, libraryResults) } }
      : {}),
    ...(removed.gamification && state.gamification
      ? { gamification: { ...removed.gamification, pendingCelebrations: state.gamification.pendingCelebrations } }
      : {}),
  };
  return inCamp(removed.meals).reduce(addMealEntry, restored);
}
