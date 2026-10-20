import './styles/main.css';
import type { BankEntry } from './core/source';
import { h } from './ui/dom';
import { mountApp } from './ui/app';

const root = document.getElementById('app') as HTMLElement;

// The sentence bank is the bulk of the download, so load it as its own chunk.
async function boot(): Promise<void> {
  root.replaceChildren(h('p', { class: 'boot', role: 'status' }, 'loading sentences'));
  try {
    const { default: bank } = await import('./data/sentences.json');
    mountApp(root, bank as unknown as BankEntry[]);
  } catch {
    root.replaceChildren(
      h(
        'div',
        { class: 'boot', role: 'alert' },
        h('p', {}, 'The sentence list could not be loaded. Check your connection and try again.'),
        h('button', { type: 'button', class: 'btn primary', onClick: () => location.reload() }, 'try again'),
      ),
    );
  }
}

void boot();
