import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { reducer, useApp, type Action } from './AppContext';
import { removedEntries, type RemovedEntries } from '../utils/undo';

const UNDO_MS = 8000;

interface PendingUndo {
  /** Distinguishes two deletes in a row, so the second restarts the clock. */
  token: number;
  label: string;
  removed: RemovedEntries;
  /** Whose entry it was. Never offered to the next account on this phone. */
  userId: string | undefined;
}

/** Deletes now and offers to put it back: `remove(action, 'Workout deleted')`. */
type RemoveWithUndo = (action: Action, label: string) => void;

const UndoContext = createContext<RemoveWithUndo | null>(null);

export function UndoProvider({ children }: { children: React.ReactNode }) {
  const { state, dispatch } = useApp();
  const [pending, setPending] = useState<PendingUndo | null>(null);
  const userId = state.currentUser?.id;

  const remove = useCallback<RemoveWithUndo>((action, label) => {
    // The reducer is pure, so running it here just answers "what would go?".
    const removed = removedEntries(state, reducer(state, action));
    dispatch(action);
    setPending(prev => ({ token: (prev?.token ?? 0) + 1, label, removed, userId: state.currentUser?.id }));
  }, [state, dispatch]);

  const token = pending?.token;
  useEffect(() => {
    if (token === undefined) return;
    const id = setTimeout(() => setPending(null), UNDO_MS);
    return () => clearTimeout(id);
  }, [token]);

  const visible = pending && pending.userId === userId ? pending : null;
  const celebrating = (state.gamification?.pendingCelebrations.length ?? 0) > 0;

  const bar = useMemo(() => visible && (
    <div
      className="fixed inset-x-0 z-[60] flex justify-center pointer-events-none px-4"
      // Celebrations own the slot above the tab bar; sit above one if it is up.
      style={{ bottom: `calc(${celebrating ? '11rem' : '5rem'} + env(safe-area-inset-bottom, 0px))` }}
    >
      <div className="pointer-events-auto max-w-sm w-full bg-dark-600 border border-dark-300 rounded-2xl shadow-2xl pl-4 pr-1 py-1 flex items-center justify-between gap-3">
        <p className="text-sm text-white">{visible.label}</p>
        <button
          onClick={() => {
            dispatch({ type: 'RESTORE_ENTRIES', payload: visible.removed });
            setPending(null);
          }}
          className="text-sm font-bold text-brand-400 hover:text-brand-300 px-4 min-h-[44px]"
        >
          Undo
        </button>
      </div>
    </div>
  ), [visible, celebrating, dispatch]);

  return (
    <UndoContext.Provider value={remove}>
      {children}
      {/* Always mounted: a live region added together with its text is not
          reliably announced. */}
      <div role="status">{bar}</div>
    </UndoContext.Provider>
  );
}

export function useRemoveWithUndo(): RemoveWithUndo {
  const ctx = useContext(UndoContext);
  if (!ctx) throw new Error('useRemoveWithUndo must be used within UndoProvider');
  return ctx;
}
