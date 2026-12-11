import { describe, expect, it } from 'vitest';
import { computeSmartSacrifice } from './smartSacrifice';

describe('computeSmartSacrifice', () => {
  it('returns empty selection when needed <= 0', () => {
    expect(
      computeSmartSacrifice([{ card: { id: 'c1', rarity: 'common' }, qty: 3 }], 0)
    ).toEqual({});
  });

  it('prioritizes duplicate copies before touching unique copies', () => {
    const cards = [
      { card: { id: 'c1', rarity: 'common' as const }, qty: 1 },
      { card: { id: 'r1', rarity: 'rare' as const }, qty: 3 },
      { card: { id: 'l1', rarity: 'legendary' as const }, qty: 1 },
    ];
    // Needs 2 -> should take 2 surplus copies from r1, keeping c1 and l1 intact and 1 copy of r1
    expect(computeSmartSacrifice(cards, 2)).toEqual({ r1: 2 });
  });

  it('prefers lower rarity duplicates first and falls back to lowest rarity unique copies', () => {
    const cards = [
      { card: { id: 'l1', rarity: 'legendary' as const }, qty: 2 },
      { card: { id: 'c1', rarity: 'common' as const }, qty: 2 },
      { card: { id: 'r1', rarity: 'rare' as const }, qty: 1 },
    ];
    // Needs 3 -> 1 surplus from c1, 1 surplus from l1, then 1 remaining copy from c1 (lowest rarity)
    expect(computeSmartSacrifice(cards, 3)).toEqual({ c1: 2, l1: 1 });
  });
});
