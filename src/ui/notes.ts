/** Grammar note chips for a sentence, and the card that explains one. */
import { notesFor, type Note, type NoteLanguage } from '../core/grammar-notes';
import { h } from './dom';

/** The card that explains a note: what it does, how to use it, examples. */
export function noteCard(note: Note): HTMLElement {
  const lang = note.language;
  return h(
    'div',
    { class: `note-card kind-${note.kind}` },
    h(
      'div',
      { class: 'note-head' },
      h('strong', { lang }, note.title),
      h('span', {}, note.kind === 'sound' ? note.name : `${note.name} (${note.kind})`),
    ),
    h('p', {}, note.says),
    h('p', { class: 'note-use' }, note.use),
    ...(note.examples.length
      ? [
          h(
            'ul',
            { class: 'note-examples' },
            ...note.examples.map((e) => h('li', {}, h('span', { lang }, e.text), h('span', { class: 'note-en' }, e.english))),
          ),
        ]
      : []),
  );
}

/** Chips for the particles and endings of one sentence; choosing a chip opens its card below. */
export function noteChips(language: NoteLanguage, text: string, marks: string | undefined): HTMLElement | null {
  const notes = notesFor(language, text, marks);
  if (notes.length === 0) return null;
  const card = h('div', { class: 'note-slot', 'aria-live': 'polite' });
  let open: Note | null = null;
  const chips = notes.map((note) => {
    const chip = h(
      'button',
      {
        type: 'button',
        class: `note-chip kind-${note.kind}`,
        'aria-expanded': 'false',
        // Keeps the typing field focused so the soft keyboard stays open.
        onPointerdown: (e: Event) => e.preventDefault(),
        onClick: () => {
          open = open === note ? null : note;
          for (const c of chips) c.setAttribute('aria-expanded', String(c === chip && open === note));
          card.replaceChildren(...(open ? [noteCard(open)] : []));
        },
      },
      h('span', { lang: note.language }, note.title),
      h('span', { class: 'note-name' }, note.name),
    );
    return chip;
  });
  return h('div', { class: 'notes' }, h('div', { class: 'note-chips' }, ...chips), card);
}
