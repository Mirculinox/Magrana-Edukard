import { describe, it, expect } from 'vitest';
import { resolveMessage, type MagranaLocale } from '@magrana/ui';
import { EDUKARD_MESSAGES, getRarityLabelKey } from './messages';
import type { CardRarity } from '../types/edukard';

const extractPlaceholders = (text: string): string[] => {
  const matches = text.match(/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/g) || [];
  return Array.from(new Set(matches.map((m) => m.replace(/\s+/g, '')))).sort();
};

describe('EDUKARD_MESSAGES i18n completeness', () => {
  const esDict = EDUKARD_MESSAGES.es!;
  const esKeys = Object.keys(esDict);

  it('has non-empty Spanish base dictionary', () => {
    expect(esKeys.length).toBeGreaterThan(50);
    for (const key of esKeys) {
      expect(typeof esDict[key]).toBe('string');
      expect(esDict[key].trim().length, `es key "${key}" should not be empty`).toBeGreaterThan(0);
    }
  });

  it.each(['ca', 'gl', 'eu'] as const)(
    'contains 100%% of es keys with non-empty translations in %s',
    (locale) => {
      const dict = EDUKARD_MESSAGES[locale]!;
      expect(dict).toBeDefined();
      const missing = esKeys.filter((k) => !dict[k] || dict[k].trim().length === 0);
      expect(missing, `Missing or empty keys in ${locale}`).toEqual([]);

      const extra = Object.keys(dict).filter((k) => !(k in esDict));
      expect(extra, `Unexpected extra keys in ${locale}`).toEqual([]);
    }
  );

  it('resolves 100%% of keys for va inheriting from ca plus Valencian overrides', () => {
    const vaDict = EDUKARD_MESSAGES.va!;
    expect(vaDict).toBeDefined();
    expect(Object.keys(vaDict).length).toBeGreaterThan(0);

    // Every va override must exist in es and be non-empty
    for (const [key, val] of Object.entries(vaDict)) {
      expect(key in esDict, `va override "${key}" does not exist in es`).toBe(true);
      expect(val.trim().length, `va override "${key}" should not be empty`).toBeGreaterThan(0);
    }

    // Resolving every es key in va returns a non-empty string (either va override or ca fallback)
    for (const key of esKeys) {
      const resolved = resolveMessage('va', key, [EDUKARD_MESSAGES]);
      expect(resolved.trim().length, `va resolved "${key}" should not be empty`).toBeGreaterThan(0);
      expect(resolved).not.toBe(key);
    }
  });

  it('preserves {{placeholders}} across all 5 locales', () => {
    const locales: MagranaLocale[] = ['ca', 'va', 'gl', 'eu'];
    for (const key of esKeys) {
      const expected = extractPlaceholders(esDict[key]);
      for (const locale of locales) {
        const val = EDUKARD_MESSAGES[locale]?.[key];
        if (val === undefined) continue; // va inherits from ca
        const actual = extractPlaceholders(val);
        expect(actual, `Placeholder mismatch in ${locale} for "${key}"`).toEqual(expected);
      }
    }
  });

  it('resolves all rarity singular and plural labels across all 5 locales', () => {
    const rarities: CardRarity[] = ['common', 'rare', 'epic', 'legendary'];
    const locales: MagranaLocale[] = ['es', 'ca', 'va', 'gl', 'eu'];
    for (const locale of locales) {
      for (const rarity of rarities) {
        const singular = resolveMessage(locale, getRarityLabelKey(rarity, false), [EDUKARD_MESSAGES]);
        const plural = resolveMessage(locale, getRarityLabelKey(rarity, true), [EDUKARD_MESSAGES]);
        expect(singular.trim().length).toBeGreaterThan(0);
        expect(plural.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('covers all teacher dashboard namespaces across all 5 locales', () => {
    const requiredNamespaces = [
      'teacher.',
      'rooms.',
      'settings.',
      'calc.',
      'priv.',
      'cols.',
      'content.',
      'students.',
      'explore.',
      'help.',
    ];
    const locales: MagranaLocale[] = ['es', 'ca', 'va', 'gl', 'eu'];

    for (const prefix of requiredNamespaces) {
      const matchingKeys = esKeys.filter((k) => k.startsWith(prefix));
      expect(matchingKeys.length, `Expected keys for namespace "${prefix}"`).toBeGreaterThan(0);
      for (const locale of locales) {
        for (const key of matchingKeys) {
          const resolved = resolveMessage(locale, key, [EDUKARD_MESSAGES]);
          expect(resolved.trim().length, `Empty resolution for ${locale}:${key}`).toBeGreaterThan(0);
          expect(resolved).not.toBe(key);
        }
      }
    }

    // Verify authentic Valencian overrides and Catalan inheritance in teacher dashboard
    expect(resolveMessage('va', 'rooms.title', [EDUKARD_MESSAGES])).toBe('Les meues Gamificacions');
    expect(resolveMessage('ca', 'rooms.title', [EDUKARD_MESSAGES])).toBe('Les meves Gamificacions');
    expect(resolveMessage('va', 'settings.generalSaveBtn', [EDUKARD_MESSAGES])).toBe('Guardar ajustos');
    expect(resolveMessage('ca', 'settings.generalSaveBtn', [EDUKARD_MESSAGES])).toBe('Desar ajustos');
    // Inherited from ca when not overridden in va
    expect(resolveMessage('va', 'teacher.subtabSettings', [EDUKARD_MESSAGES])).toBe('⚙️ Ajustos');
  });
});
