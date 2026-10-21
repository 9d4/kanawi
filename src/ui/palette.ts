import { h } from './dom';

export interface Command {
  group: string;
  title: string;
  run(): void;
  /** Called while the command is highlighted, e.g. to preview a theme. */
  preview?(): void;
}

/** Monkeytype-style command line: filter, arrow keys, enter. Resolves when closed. */
export function openPalette(commands: readonly Command[], onClose: () => void, startTitle?: string): void {
  const input = h('input', {
    type: 'text',
    placeholder: 'type a command',
    'aria-label': 'command',
    spellcheck: false,
    autocomplete: 'off',
    role: 'combobox',
    'aria-expanded': 'true',
    'aria-controls': 'palette-list',
    'aria-autocomplete': 'list',
  });
  const list = h('ul', { role: 'listbox', id: 'palette-list', 'aria-label': 'commands' });
  const box = h('div', { class: 'palette', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'command line' }, input, list);
  const overlay = h('div', { class: 'overlay', onMousedown: (e: Event) => e.target === overlay && close() }, box);
  let shown: Command[] = [];
  let active = Math.max(
    0,
    commands.findIndex((c) => c.title === startTitle),
  );

  function render(): void {
    const q = input.value.trim().toLowerCase();
    shown = commands.filter((c) => `${c.group} ${c.title}`.toLowerCase().includes(q));
    active = Math.min(active, Math.max(0, shown.length - 1));
    list.replaceChildren(
      ...shown.map((c, i) =>
        h(
          'li',
          {
            role: 'option',
            id: `palette-opt-${i}`,
            class: i === active ? 'active' : '',
            'aria-selected': String(i === active),
            onMousemove: () => {
              if (active !== i) {
                active = i;
                highlight();
              }
            },
            onClick: () => choose(i),
          },
          h('span', { class: 'group' }, c.group),
          c.title,
        ),
      ),
    );
    input.setAttribute('aria-activedescendant', shown.length ? `palette-opt-${active}` : '');
    shown[active]?.preview?.();
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function highlight(): void {
    [...list.children].forEach((li, i) => {
      li.classList.toggle('active', i === active);
      li.setAttribute('aria-selected', String(i === active));
    });
    input.setAttribute('aria-activedescendant', `palette-opt-${active}`);
    shown[active]?.preview?.();
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function choose(i: number): void {
    const c = shown[i];
    if (!c) return;
    close();
    c.run();
  }

  function close(): void {
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    onClose();
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(1, shown.length);
      highlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Tab') {
      e.preventDefault();
    }
    e.stopPropagation();
  }

  input.addEventListener('input', () => {
    active = 0;
    render();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.append(overlay);
  render();
  input.focus();
}
