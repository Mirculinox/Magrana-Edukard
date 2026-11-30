-- ============================================================================
-- Magrana Edukard v7 — Soporte de imagen personalizada en cartas (image_url)
-- ============================================================================

ALTER TABLE public.edukard_cards
  ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT NULL;
