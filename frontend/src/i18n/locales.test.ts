import { describe, expect, it } from 'vitest';
import { namespaces, resources } from './resources';

type Tree = { [key: string]: string | Tree };

const PLURAL = /_(zero|one|two|few|many|other)$/;

/** Leaf keys, with plural suffixes removed (each language has its own plural forms). */
function keys(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k.replace(PLURAL, '')}`] : keys(v, `${prefix}${k}.`));
}

function leaves(tree: Tree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [[`${prefix}${k}`, v] as [string, string]] : leaves(v, `${prefix}${k}.`));
}

const placeholders = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

describe('translation files', () => {
  for (const ns of namespaces) {
    const fr = resources.fr[ns] as Tree;

    it.each(['en', 'ar'] as const)(`${ns}: %s has exactly the French keys`, (lang) => {
      const other = resources[lang][ns] as Tree;
      expect([...new Set(keys(other))].sort()).toEqual([...new Set(keys(fr))].sort());
    });

    it.each(['fr', 'en', 'ar'] as const)(`${ns}: %s has no empty text`, (lang) => {
      const empty = leaves(resources[lang][ns] as Tree).filter(([, v]) => v.trim() === '').map(([k]) => k);
      expect(empty).toEqual([]);
    });

    it.each(['en', 'ar'] as const)(`${ns}: %s keeps the {{placeholders}} of the French text`, (lang) => {
      const frLeaves = new Map(leaves(fr));
      const wrong = leaves(resources[lang][ns] as Tree)
        .filter(([k]) => frLeaves.has(k)) // plural forms that exist only in one language are skipped
        .filter(([k, v]) => placeholders(v).join() !== placeholders(frLeaves.get(k)!).join()
          // Arabic "one"/"two"/"zero" forms may spell the number in words instead of {{count}}
          && !(lang === 'ar' && PLURAL.test(k)))
        .map(([k]) => k);
      expect(wrong).toEqual([]);
    });
  }
});
