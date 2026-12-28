import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadNotes, removeNote, saveDraft, saveNote } from '../src/notes.ts';

const memory = () => {
  const items = new Map<string, string>();
  return { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) } as Storage;
};

describe('notes', () => {
  it('keeps notes per peak, newest trip first, and clears the draft on save', () => {
    const storage = memory();
    saveDraft(1, { id: 'a', date: '', text: 'half' }, storage);
    expect(loadNotes(1, storage).draft?.text).toBe('half');
    saveNote(1, { id: 'a', date: '2026-01-01', text: 'first' }, storage);
    saveNote(1, { id: 'b', date: '2026-02-01', text: 'second' }, storage);
    saveNote(1, { id: 'a', date: '2026-01-01', text: 'edited' }, storage);
    expect(loadNotes(1, storage).entries.map((n) => n.text)).toEqual(['second', 'edited']);
    expect(loadNotes(1, storage).draft).toBeNull();
    expect(loadNotes(2, storage).entries).toEqual([]);
    removeNote(1, 'b', storage);
    expect(loadNotes(1, storage).entries).toHaveLength(1);
  });

  it('survives corrupt storage and reports a refused write', () => {
    const storage = memory();
    storage.setItem('mountainz.notes', '{nope');
    expect(loadNotes(1, storage).entries).toEqual([]);
    const full = { getItem: () => null, setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(saveNote(1, { id: 'a', date: '', text: 'x' }, full)).toBe(false);
  });
});

describe('history data', () => {
  const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}`, 'utf8'));

  it('only covers peaks with routes, each with facts and a source', () => {
    const routed = new Set(read('routes.json').peaks.filter((p: any) => p.routes.length).map((p: any) => String(p.id)));
    for (const [id, entry] of Object.entries<any>(read('history.json'))) {
      expect(routed.has(id), id).toBe(true);
      expect(entry.items.length, id).toBeGreaterThan(0);
      expect(entry.sources[0], id).toMatch(/^https:/);
    }
  });
});
