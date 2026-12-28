/** Personal notes per peak, kept only in this browser. */
export interface Note {
  id: string;
  /** Date of the trip as YYYY-MM-DD, or empty. */
  date: string;
  text: string;
}

export interface PeakNotes {
  entries: Note[];
  /** Unsaved text, so switching tabs does not lose it. */
  draft: Note | null;
}

const KEY = 'mountainz.notes';

function loadAll(storage: Storage): Record<string, PeakNotes> {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export function loadNotes(peakId: number, storage: Storage = localStorage): PeakNotes {
  const found = loadAll(storage)[peakId];
  return { entries: Array.isArray(found?.entries) ? found.entries : [], draft: found?.draft ?? null };
}

/** Returns false if the browser refused to store it. */
function saveNotes(peakId: number, notes: PeakNotes, storage: Storage): boolean {
  const all = loadAll(storage);
  all[peakId] = notes;
  try {
    storage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export const saveDraft = (peakId: number, draft: Note | null, storage: Storage = localStorage) =>
  saveNotes(peakId, { ...loadNotes(peakId, storage), draft }, storage);

/** Adds a note or replaces the one with the same id, newest trip first, and clears the draft. */
export function saveNote(peakId: number, note: Note, storage: Storage = localStorage): boolean {
  const others = loadNotes(peakId, storage).entries.filter((n) => n.id !== note.id);
  const entries = [note, ...others].sort((a, b) => b.date.localeCompare(a.date));
  return saveNotes(peakId, { entries, draft: null }, storage);
}

export function removeNote(peakId: number, noteId: string, storage: Storage = localStorage): boolean {
  const notes = loadNotes(peakId, storage);
  return saveNotes(peakId, { ...notes, entries: notes.entries.filter((n) => n.id !== noteId) }, storage);
}
