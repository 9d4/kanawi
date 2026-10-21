import './styles/main.css';
import type { BankEntry, Language } from './core/source';
import { h } from './ui/dom';
import { mountApp } from './ui/app';

const root = document.getElementById('app') as HTMLElement;

// Sentences are the bulk of the download, so each language is its own chunk, loaded when needed.
async function loadBank(language: Language): Promise<readonly BankEntry[]> {
  const module = language === 'ko' ? await import('./data/sentences-ko.json') : await import('./data/sentences.json');
  return module.default as unknown as BankEntry[];
}

async function boot(): Promise<void> {
  root.replaceChildren(h('p', { class: 'boot', role: 'status' }, 'loading sentences'));
  try {
    await mountApp(root, loadBank);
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
