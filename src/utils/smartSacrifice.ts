import type { CardRarity, EdukardCard } from '../types/edukard';

export const RARITY_RANK: Record<CardRarity, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

/**
 * Calcula una preselección automática inteligente de `needed` cartas de temario a sacrificar:
 * 1) Prioriza copias repetidas (qty > 1) preservando al menos 1 copia de cada carta mientras sea posible.
 * 2) Ordena de menor a mayor rareza (Común -> Rara -> Épica -> Legendaria) para proteger cartas valiosas.
 */
export function computeSmartSacrifice(
  eligibleCards: Array<{ card: Pick<EdukardCard, 'id' | 'rarity'>; qty: number }>,
  needed: number
): Record<string, number> {
  const picked: Record<string, number> = {};
  if (needed <= 0) return picked;

  let remaining = needed;

  // Pasada 1: solo excedente repetido (qty - 1), ordenando por menor rareza primero
  const withSurplus = [...eligibleCards]
    .filter((item) => item.qty > 1)
    .sort((a, b) => {
      const rDiff = (RARITY_RANK[a.card.rarity] || 4) - (RARITY_RANK[b.card.rarity] || 4);
      if (rDiff !== 0) return rDiff;
      return b.qty - a.qty;
    });

  for (const item of withSurplus) {
    if (remaining <= 0) break;
    const take = Math.min(item.qty - 1, remaining);
    if (take > 0) {
      picked[item.card.id] = (picked[item.card.id] || 0) + take;
      remaining -= take;
    }
  }

  // Pasada 2: si aún faltan, consumir últimas copias de menor a mayor rareza
  if (remaining > 0) {
    const byRarity = [...eligibleCards].sort(
      (a, b) => (RARITY_RANK[a.card.rarity] || 4) - (RARITY_RANK[b.card.rarity] || 4)
    );
    for (const item of byRarity) {
      if (remaining <= 0) break;
      const already = picked[item.card.id] || 0;
      const avail = item.qty - already;
      if (avail <= 0) continue;
      const take = Math.min(avail, remaining);
      picked[item.card.id] = already + take;
      remaining -= take;
    }
  }

  return picked;
}
