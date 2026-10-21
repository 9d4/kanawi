/** Every sentence set of a language, read straight from src/data/sets (the files the app loads on demand). */
export type Entry = [string, string, string, string?, string?];

const files = import.meta.glob('../src/data/sets/*.json', { eager: true, import: 'default' }) as Record<string, Entry[]>;

export function setsOf(language: 'ja' | 'ko'): Record<string, Entry[]> {
  const out: Record<string, Entry[]> = {};
  for (const [path, entries] of Object.entries(files)) {
    const match = /\/(ja|ko)-([a-z0-9]+)\.json$/.exec(path);
    if (match?.[1] === language) out[match[2] as string] = entries;
  }
  return out;
}

export const all = (language: 'ja' | 'ko'): Entry[] => Object.values(setsOf(language)).flat();
