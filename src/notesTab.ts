import { h } from './dom.ts';
import { loadNotes, removeNote, saveDraft, saveNote, type Note } from './notes.ts';
import type { Peak } from './types.ts';

const showDate = (date: string) =>
  date
    ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : 'No date';

export function renderNotes(el: HTMLElement, peak: Peak) {
  const { entries, draft } = loadNotes(peak.id);
  let id = draft?.id ?? crypto.randomUUID();

  const date = h('input', { type: 'date', name: 'date' });
  date.value = draft?.date ?? '';
  const text = h('textarea', { name: 'note', rows: '6', placeholder: 'Conditions you found, who you went with, what you would do differently…' });
  text.value = draft?.text ?? '';
  const status = h('p', { class: 'muted', role: 'status' });
  const current = (): Note => ({ id, date: date.value, text: text.value.trim() });
  const failed = 'Could not save: browser storage is full or unavailable.';

  const form = h(
    'form',
    {
      class: 'notes',
      oninput: () => {
        status.textContent = saveDraft(peak.id, { id, date: date.value, text: text.value }) ? '' : failed;
      },
      onsubmit: (e) => {
        e.preventDefault();
        if (!current().text) status.textContent = 'Write something first.';
        else if (saveNote(peak.id, current())) renderNotes(el, peak);
        else status.textContent = failed;
      },
    },
    h('label', {}, h('span', {}, 'Date of trip (optional)'), date),
    h('label', {}, h('span', {}, 'Your experience'), text),
    h('button', { type: 'submit' }, 'Save note'),
    status,
  );

  el.replaceChildren(
    h('p', { class: 'muted' }, 'Private to this browser. Clearing browser data deletes your notes.'),
    form,
    ...entries.map((note) =>
      h(
        'article',
        { class: 'note-entry' },
        h('h3', {}, showDate(note.date)),
        h('p', {}, note.text),
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              id = note.id;
              date.value = note.date;
              text.value = note.text;
              saveDraft(peak.id, note);
              text.focus();
            },
          },
          'Edit',
        ),
        ' ',
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              if (!confirm('Delete this note?')) return;
              removeNote(peak.id, note.id);
              // Drop a draft of the deleted note so it does not come back.
              if (loadNotes(peak.id).draft?.id === note.id) saveDraft(peak.id, null);
              renderNotes(el, peak);
            },
          },
          'Delete',
        ),
      ),
    ),
  );
}
