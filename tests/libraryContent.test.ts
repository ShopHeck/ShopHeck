import { describe, expect, it } from 'vitest';
import { LIBRARY_ITEMS, TECHNIQUE_LIBRARY, formatPrescription, getLibraryItem } from '../src/data/library';

describe('library content', () => {
  it('gives every item its own id and name', () => {
    // Favourites, results and the queue store ids, and the lookup keeps only
    // the last of a duplicated pair.
    expect(new Set(LIBRARY_ITEMS.map(i => i.id)).size).toBe(LIBRARY_ITEMS.length);
    expect(new Set(LIBRARY_ITEMS.map(i => i.name)).size).toBe(LIBRARY_ITEMS.length);
  });

  it('links techniques only to others that exist', () => {
    const broken = TECHNIQUE_LIBRARY.flatMap(t =>
      t.linkedTechniques.filter(id => id === t.id || !getLibraryItem(id)).map(id => `${t.id} → ${id}`));
    expect(broken).toEqual([]);
  });

  it('gives every item a readable prescription, cues and a safety note', () => {
    const incomplete = LIBRARY_ITEMS
      .filter(i => !formatPrescription(i.prescription).trim() || i.cues.length === 0 || i.contraindications.length === 0)
      .map(i => i.id);
    expect(incomplete).toEqual([]);
  });
});
