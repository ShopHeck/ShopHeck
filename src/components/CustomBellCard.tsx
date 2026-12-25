import { useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { clearCustomBell, fileToDataUrl, hasCustomBell, setCustomBell } from '../utils/customBell';

/**
 * The bell shares localStorage (about 5 MB on iOS) with the training log. A
 * large one would leave no room to save workouts, which matter far more.
 */
const MAX_BELL_BYTES = 1024 * 1024;

/** Lets a fighter swap the round-start bell for their own sound. */
export default function CustomBellCard({ disabled }: { disabled: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [hasBell, setHasBell] = useState(hasCustomBell);
  const [error, setError] = useState('');

  async function choose(file: File | undefined) {
    if (!file) return;
    setError('');
    if (file.size > MAX_BELL_BYTES) {
      setError('That file is over 1 MB. Try a clip of a few seconds.');
      return;
    }
    try {
      setCustomBell(await fileToDataUrl(file));
      setHasBell(true);
    } catch {
      setError('That sound could not be saved. Try a shorter clip.');
    }
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Bell size={16} className={`flex-shrink-0 ${hasBell ? 'text-brand-400' : 'text-gray-400'}`} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">Round Bell</p>
            <p className="text-xs text-gray-400">{hasBell ? 'Using your own sound' : 'Using the built-in bell'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {hasBell && (
            <button onClick={() => { clearCustomBell(); setHasBell(false); }} disabled={disabled}
              className="text-xs font-semibold text-gray-400 hover:text-red-400 px-3 min-h-[44px] disabled:opacity-40">
              Remove
            </button>
          )}
          <button onClick={() => inputRef.current?.click()} disabled={disabled}
            className="btn-secondary px-3 min-h-[44px] text-xs rounded-xl disabled:opacity-40">
            {hasBell ? 'Change' : 'Choose sound'}
          </button>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        aria-label="Choose a round-start bell sound"
        accept=".mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,audio/*"
        className="hidden"
        onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }}
      />
      {error && <p role="alert" className="text-xs text-red-400 mt-2">{error}</p>}
    </div>
  );
}
