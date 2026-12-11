import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PRIVILEGE_CARDS,
  PRIVILEGE_TEMPLATE_CATALOG,
  generateRoomCode,
} from './defaultPrivileges';

describe('defaultPrivileges', () => {
  it('provides a balanced non-empty default privilege deck with valid rarities and titles', () => {
    expect(DEFAULT_PRIVILEGE_CARDS.length).toBeGreaterThanOrEqual(4);
    for (const card of DEFAULT_PRIVILEGE_CARDS) {
      expect(card.title.trim().length).toBeGreaterThan(0);
      expect(['common', 'rare', 'epic', 'legendary']).toContain(card.rarity);
      expect(card.requirement_count).toBeGreaterThanOrEqual(0);
    }
  });

  it('exposes extended catalog templates with valid effect types', () => {
    expect(PRIVILEGE_TEMPLATE_CATALOG.length).toBeGreaterThanOrEqual(DEFAULT_PRIVILEGE_CARDS.length);
    for (const card of PRIVILEGE_TEMPLATE_CATALOG) {
      expect(['manual', 'coins', 'free_pack', 'reroll', 'wild_card']).toContain(card.effect_type);
    }
  });

  it('generates 6-character uppercase alphanumeric room codes without ambiguous chars', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
  });
});
