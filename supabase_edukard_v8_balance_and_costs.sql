-- ============================================================================
-- Magrana Edukard v8 — Equilibrio Monte Carlo, Coste en Monedas y Regulación
-- ============================================================================
-- 1. Ajusta las probabilidades reales en edukard_open_pack:
--    - Rarezas: 55% Común / 25% Rara / 14% Épica / 6% Legendaria
--    - Privilegios: 8% por ranura (máx. 1/sobre => ~22,1% de sobres; ~1 cada 2 semanas)
-- 2. Añade coin_cost opcional a edukard_cards (coste en monedas al activar un privilegio,
--    combinable con cualquier sacrificio de cartas o usable solo con monedas).
-- 3. Añade coins_spent a edukard_redemptions y reembolso atómico de monedas si el docente
--    rechaza un canje pendiente.
-- ============================================================================

-- 1. Nuevas columnas (idempotentes)
ALTER TABLE public.edukard_cards
  ADD COLUMN IF NOT EXISTS coin_cost INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.edukard_redemptions
  ADD COLUMN IF NOT EXISTS coins_spent INTEGER NOT NULL DEFAULT 0;

-- Asegurar que coin_cost nunca sea negativo
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'edukard_cards_coin_cost_nonneg'
  ) THEN
    ALTER TABLE public.edukard_cards
      ADD CONSTRAINT edukard_cards_coin_cost_nonneg CHECK (coin_cost >= 0);
  END IF;
END $$;

-- 2. Actualizar edukard_open_pack con probabilidades calibradas (55/25/14/6 y 8% privilegio/ranura)
DROP FUNCTION IF EXISTS public.edukard_open_pack(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.edukard_open_pack(UUID, TEXT, TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.edukard_open_pack(
  p_room_id UUID,
  p_student_key TEXT,
  p_student_name TEXT DEFAULT 'Alumno',
  p_magrana_student_id TEXT DEFAULT NULL,
  p_collection_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.edukard_rooms;
  v_wallet public.edukard_wallets;
  v_study_pool_count INTEGER;
  v_priv_pool_count INTEGER;
  v_roll DOUBLE PRECISION;
  v_target_rarity TEXT;
  v_want_privilege BOOLEAN;
  v_card public.edukard_cards;
  v_new_qty INTEGER;
  v_drawn JSONB := '[]'::jsonb;
  v_picked_ids UUID[] := ARRAY[]::UUID[];
  v_priv_drawn_in_pack INTEGER := 0;
  i INTEGER;
BEGIN
  SELECT * INTO v_room FROM public.edukard_rooms WHERE id = p_room_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sala no encontrada o inactiva';
  END IF;

  IF p_collection_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.edukard_room_collections rc
      WHERE rc.room_id = p_room_id AND rc.collection_id = p_collection_id
    ) THEN
      RAISE EXCEPTION 'Esa colección no está activa en esta gamificación';
    END IF;
  END IF;

  SELECT COUNT(*) INTO v_study_pool_count
  FROM public.edukard_cards c
  WHERE c.is_active = TRUE
    AND c.kind = 'study'
    AND (
      (p_collection_id IS NOT NULL AND c.collection_id = p_collection_id)
      OR (p_collection_id IS NULL AND c.collection_id IN (
        SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id
      ))
    );

  IF v_study_pool_count = 0 THEN
    RAISE EXCEPTION 'El docente aún no ha activado cartas de temario para este sobre';
  END IF;

  SELECT COUNT(*) INTO v_priv_pool_count
  FROM public.edukard_cards c
  WHERE c.is_active = TRUE
    AND c.room_id = p_room_id
    AND c.kind <> 'study'
    AND (
      p_collection_id IS NULL
      OR c.scope_collection_id IS NULL
      OR c.scope_collection_id = p_collection_id
    );

  v_wallet := public.edukard_ensure_wallet(p_room_id, p_student_key, p_student_name, p_magrana_student_id);

  IF v_wallet.coins < v_room.pack_cost THEN
    RAISE EXCEPTION 'No tienes suficientes monedas (necesitas %)', v_room.pack_cost;
  END IF;

  UPDATE public.edukard_wallets
  SET coins = coins - v_room.pack_cost,
      packs_opened = packs_opened + 1,
      updated_at = NOW()
  WHERE id = v_wallet.id
  RETURNING * INTO v_wallet;

  INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, note)
  VALUES (p_room_id, p_student_key, -v_room.pack_cost, 'pack_open', 'Apertura de sobre');

  -- Distribución calibrada v8:
  -- Rarezas: 6% Legendaria (<0.06), 14% Épica (<0.20), 25% Rara (<0.45), 55% Común.
  -- Privilegios: 8% por ranura, máx. 1 por sobre (~22,1% de sobres llevan 1 privilegio).
  FOR i IN 1..v_room.cards_per_pack LOOP
    v_roll := random();
    IF v_roll < 0.06 THEN
      v_target_rarity := 'legendary';
    ELSIF v_roll < 0.20 THEN
      v_target_rarity := 'epic';
    ELSIF v_roll < 0.45 THEN
      v_target_rarity := 'rare';
    ELSE
      v_target_rarity := 'common';
    END IF;

    v_want_privilege := (v_priv_pool_count > 0 AND v_priv_drawn_in_pack = 0 AND random() < 0.08);
    v_card := NULL;

    IF v_want_privilege THEN
      SELECT c.* INTO v_card
      FROM public.edukard_cards c
      WHERE c.is_active = TRUE
        AND c.room_id = p_room_id
        AND c.kind <> 'study'
        AND c.rarity = v_target_rarity
        AND NOT (c.id = ANY(v_picked_ids))
        AND (
          p_collection_id IS NULL
          OR c.scope_collection_id IS NULL
          OR c.scope_collection_id = p_collection_id
        )
      ORDER BY random()
      LIMIT 1;

      IF NOT FOUND THEN
        SELECT c.* INTO v_card
        FROM public.edukard_cards c
        WHERE c.is_active = TRUE
          AND c.room_id = p_room_id
          AND c.kind <> 'study'
          AND NOT (c.id = ANY(v_picked_ids))
          AND (
            p_collection_id IS NULL
            OR c.scope_collection_id IS NULL
            OR c.scope_collection_id = p_collection_id
          )
        ORDER BY random()
        LIMIT 1;
      END IF;

      IF FOUND THEN
        v_priv_drawn_in_pack := v_priv_drawn_in_pack + 1;
      END IF;
    END IF;

    IF v_card.id IS NULL THEN
      SELECT c.* INTO v_card
      FROM public.edukard_cards c
      WHERE c.is_active = TRUE
        AND c.kind = 'study'
        AND c.rarity = v_target_rarity
        AND NOT (c.id = ANY(v_picked_ids))
        AND (
          (p_collection_id IS NOT NULL AND c.collection_id = p_collection_id)
          OR (p_collection_id IS NULL AND c.collection_id IN (
            SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id
          ))
        )
      ORDER BY random()
      LIMIT 1;
    END IF;

    IF v_card.id IS NULL THEN
      SELECT c.* INTO v_card
      FROM public.edukard_cards c
      WHERE c.is_active = TRUE
        AND c.kind = 'study'
        AND NOT (c.id = ANY(v_picked_ids))
        AND (
          (p_collection_id IS NOT NULL AND c.collection_id = p_collection_id)
          OR (p_collection_id IS NULL AND c.collection_id IN (
            SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id
          ))
        )
      ORDER BY random()
      LIMIT 1;
    END IF;

    IF v_card.id IS NULL THEN
      SELECT c.* INTO v_card
      FROM public.edukard_cards c
      WHERE c.is_active = TRUE
        AND c.kind = 'study'
        AND (
          (p_collection_id IS NOT NULL AND c.collection_id = p_collection_id)
          OR (p_collection_id IS NULL AND c.collection_id IN (
            SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id
          ))
        )
      ORDER BY random()
      LIMIT 1;
    END IF;

    v_picked_ids := array_append(v_picked_ids, v_card.id);

    INSERT INTO public.edukard_inventory (room_id, student_key, card_id, quantity, ever_owned, updated_at)
    VALUES (p_room_id, p_student_key, v_card.id, 1, TRUE, NOW())
    ON CONFLICT (room_id, student_key, card_id) DO UPDATE
      SET quantity = edukard_inventory.quantity + 1,
          ever_owned = TRUE,
          updated_at = NOW()
    RETURNING quantity INTO v_new_qty;

    v_drawn := v_drawn || jsonb_build_array(jsonb_build_object(
      'card_id', v_card.id,
      'title', v_card.title,
      'summary', v_card.summary,
      'rarity', v_card.rarity,
      'kind', v_card.kind,
      'icon', v_card.icon,
      'color', v_card.color,
      'image_url', v_card.image_url,
      'new_quantity', v_new_qty,
      'is_new', (v_new_qty = 1)
    ));
  END LOOP;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'coins', v_wallet.coins,
    'packs_opened', v_wallet.packs_opened,
    'cards', v_drawn
  );
END;
$$;

-- 3. Actualizar edukard_play_card para soportar coin_cost opcional (sin cobro si falla Flash)
DROP FUNCTION IF EXISTS public.edukard_play_card(UUID, TEXT, TEXT, UUID, BOOLEAN, UUID, INTEGER, JSONB);
DROP FUNCTION IF EXISTS public.edukard_play_card(UUID, TEXT, TEXT, UUID, BOOLEAN, UUID, INTEGER, JSONB, UUID);

CREATE OR REPLACE FUNCTION public.edukard_play_card(
  p_room_id UUID,
  p_student_key TEXT,
  p_student_name TEXT,
  p_card_id UUID,
  p_flash_passed BOOLEAN DEFAULT FALSE,
  p_flash_card_id UUID DEFAULT NULL,
  p_flash_selected_index INTEGER DEFAULT NULL,
  p_sacrificed_cards JSONB DEFAULT NULL,
  p_flash_question_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.edukard_rooms;
  v_card public.edukard_cards;
  v_flash_card public.edukard_cards;
  v_flash_q public.edukard_questions;
  v_inv public.edukard_inventory;
  v_req_inv public.edukard_inventory;
  v_req_card public.edukard_cards;
  v_wallet public.edukard_wallets;
  v_effective_flash_passed BOOLEAN := COALESCE(p_flash_passed, FALSE);
  v_flash_failed BOOLEAN := FALSE;
  v_coin_cost INTEGER := 0;
  v_needed INTEGER;
  v_remaining INTEGER;
  v_take INTEGER;
  v_row RECORD;
  v_item JSONB;
  v_item_card_id UUID;
  v_item_count INTEGER;
  v_selected_total INTEGER := 0;
  v_consumed JSONB := '[]'::jsonb;
  v_redemption public.edukard_redemptions;
  v_auto_coins_awarded INTEGER := 0;
  v_final_status TEXT;
  v_rar TEXT;
  v_rar_needed INTEGER;
  v_rar_have INTEGER;
  v_rar_selected JSONB := '{}'::jsonb;
  v_total_mix_needed INTEGER := 0;
BEGIN
  SELECT * INTO v_room FROM public.edukard_rooms WHERE id = p_room_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sala no encontrada';
  END IF;

  SELECT * INTO v_card FROM public.edukard_cards WHERE id = p_card_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Carta no encontrada';
  END IF;

  SELECT * INTO v_inv
  FROM public.edukard_inventory
  WHERE room_id = p_room_id AND student_key = p_student_key AND card_id = p_card_id
  FOR UPDATE;

  IF NOT FOUND OR v_inv.quantity < 1 THEN
    RAISE EXCEPTION 'No tienes ninguna copia disponible de esta carta';
  END IF;

  v_coin_cost := GREATEST(0, COALESCE(v_card.coin_cost, 0));

  -- Validación server-side de Pregunta Flash desde Banco de Preguntas o carta legacy
  IF p_flash_question_id IS NOT NULL AND p_flash_selected_index IS NOT NULL THEN
    SELECT * INTO v_flash_q FROM public.edukard_questions WHERE id = p_flash_question_id;
    IF FOUND THEN
      IF p_flash_selected_index = v_flash_q.correct_index THEN
        v_effective_flash_passed := TRUE;
        v_flash_failed := FALSE;
      ELSE
        v_effective_flash_passed := FALSE;
        v_flash_failed := TRUE;
      END IF;
    END IF;
  ELSIF p_flash_card_id IS NOT NULL AND p_flash_selected_index IS NOT NULL THEN
    SELECT * INTO v_flash_card FROM public.edukard_cards WHERE id = p_flash_card_id;
    IF FOUND AND v_flash_card.flash_question IS NOT NULL THEN
      IF p_flash_selected_index = v_flash_card.flash_correct_index THEN
        v_effective_flash_passed := TRUE;
        v_flash_failed := FALSE;
      ELSE
        v_effective_flash_passed := FALSE;
        v_flash_failed := TRUE;
      END IF;
    END IF;
  END IF;

  -- Si falla la Pregunta Flash -> se destruye SOLO la carta jugada (ni cartas de temario ni monedas se pierden)
  IF v_flash_failed THEN
    UPDATE public.edukard_inventory
    SET quantity = quantity - 1, updated_at = NOW()
    WHERE id = v_inv.id;

    v_consumed := jsonb_build_array(jsonb_build_object(
      'card_id', v_card.id,
      'title', v_card.title,
      'count', 1
    ));

    INSERT INTO public.edukard_redemptions (
      room_id, student_key, student_name, card_id, card_title, card_rarity,
      status, flash_passed, consumed_summary, coins_spent, teacher_note,
      target_teacher_id, scope_label, effect_type, refunded, resolved_at
    )
    VALUES (
      p_room_id,
      p_student_key,
      COALESCE(NULLIF(TRIM(p_student_name), ''), 'Alumno'),
      v_card.id,
      v_card.title,
      v_card.rarity,
      'rejected',
      FALSE,
      v_consumed,
      0,
      'Pregunta Flash fallada — carta destruida sin efecto',
      v_card.teacher_id,
      v_card.scope_label,
      v_card.effect_type,
      FALSE,
      NOW()
    )
    RETURNING * INTO v_redemption;

    RETURN jsonb_build_object(
      'ok', TRUE,
      'flash_failed', TRUE,
      'redemption', to_jsonb(v_redemption),
      'consumed', v_consumed,
      'coins_awarded', 0,
      'coins_spent', 0
    );
  END IF;

  -- Si tiene coste en monedas, comprobar saldo antes de consumir cartas
  IF v_coin_cost > 0 THEN
    v_wallet := public.edukard_ensure_wallet(p_room_id, p_student_key, p_student_name, NULL);
    SELECT * INTO v_wallet FROM public.edukard_wallets WHERE id = v_wallet.id FOR UPDATE;
    IF v_wallet.coins < v_coin_cost THEN
      RAISE EXCEPTION 'Necesitas % monedas para jugar "%" (tienes %)', v_coin_cost, v_card.title, v_wallet.coins;
    END IF;
  END IF;

  -- Validar y consumir requisitos según requirement_type
  IF v_card.requirement_type = 'same_card_copies' AND v_card.requirement_count > 1 THEN
    v_needed := v_card.requirement_count;
    IF v_inv.quantity < v_needed THEN
      RAISE EXCEPTION 'Necesitas % copias de "%" para jugarla (tienes %)', v_needed, v_card.title, v_inv.quantity;
    END IF;
    v_take := CASE WHEN v_card.consume_requirements THEN v_needed ELSE 1 END;
    UPDATE public.edukard_inventory SET quantity = quantity - v_take, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', v_take));

  ELSIF v_card.requirement_type = 'specific_card_copies' AND v_card.requirement_card_id IS NOT NULL AND v_card.requirement_count > 0 THEN
    SELECT * INTO v_req_card FROM public.edukard_cards WHERE id = v_card.requirement_card_id;
    SELECT * INTO v_req_inv
    FROM public.edukard_inventory
    WHERE room_id = p_room_id AND student_key = p_student_key AND card_id = v_card.requirement_card_id
    FOR UPDATE;

    IF NOT FOUND OR v_req_inv.quantity < v_card.requirement_count THEN
      RAISE EXCEPTION 'Necesitas % copias de "%" para jugar esta carta (tienes %)',
        v_card.requirement_count, COALESCE(v_req_card.title, 'la carta requerida'), COALESCE(v_req_inv.quantity, 0);
    END IF;

    UPDATE public.edukard_inventory SET quantity = quantity - 1, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', 1));

    IF v_card.consume_requirements THEN
      UPDATE public.edukard_inventory SET quantity = quantity - v_card.requirement_count, updated_at = NOW() WHERE id = v_req_inv.id;
      v_consumed := v_consumed || jsonb_build_array(jsonb_build_object(
        'card_id', v_req_card.id,
        'title', COALESCE(v_req_card.title, 'Requisito'),
        'count', v_card.requirement_count
      ));
    END IF;

  ELSIF v_card.requirement_type = 'rarity_mix' AND v_card.requirement_rarities IS NOT NULL THEN
    FOR v_rar IN SELECT unnest(ARRAY['common', 'rare', 'epic', 'legendary']) LOOP
      v_rar_needed := GREATEST(0, COALESCE((v_card.requirement_rarities ->> v_rar)::INTEGER, 0));
      v_total_mix_needed := v_total_mix_needed + v_rar_needed;
      IF v_rar_needed > 0 THEN
        SELECT COALESCE(SUM(inv.quantity), 0) INTO v_rar_have
        FROM public.edukard_inventory inv
        JOIN public.edukard_cards c ON c.id = inv.card_id
        WHERE inv.room_id = p_room_id
          AND inv.student_key = p_student_key
          AND inv.quantity > 0
          AND inv.card_id <> p_card_id
          AND c.kind = 'study'
          AND c.is_active = TRUE
          AND c.collection_id IN (SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id)
          AND (v_card.scope_collection_id IS NULL OR c.collection_id = v_card.scope_collection_id)
          AND c.rarity = v_rar;

        IF v_rar_have < v_rar_needed THEN
          RAISE EXCEPTION 'Te faltan cartas de rareza % para jugar "%" (tienes %, necesitas %)',
            v_rar, v_card.title, v_rar_have, v_rar_needed;
        END IF;
      END IF;
    END LOOP;

    UPDATE public.edukard_inventory SET quantity = quantity - 1, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', 1));

    IF v_card.consume_requirements AND v_total_mix_needed > 0 THEN
      IF p_sacrificed_cards IS NOT NULL AND jsonb_typeof(p_sacrificed_cards) = 'array' AND jsonb_array_length(p_sacrificed_cards) > 0 THEN
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_sacrificed_cards)
        LOOP
          v_item_card_id := (v_item ->> 'card_id')::UUID;
          v_item_count := GREATEST(0, COALESCE((v_item ->> 'count')::INTEGER, 0));
          IF v_item_count <= 0 OR v_item_card_id = p_card_id THEN CONTINUE; END IF;

          SELECT inv.id AS inv_id, inv.quantity, c.id AS cid, c.title, c.rarity
          INTO v_row
          FROM public.edukard_inventory inv
          JOIN public.edukard_cards c ON c.id = inv.card_id
          WHERE inv.room_id = p_room_id
            AND inv.student_key = p_student_key
            AND inv.card_id = v_item_card_id
            AND c.kind = 'study'
            AND c.is_active = TRUE
            AND c.collection_id IN (SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id)
            AND (v_card.scope_collection_id IS NULL OR c.collection_id = v_card.scope_collection_id)
          FOR UPDATE;

          IF NOT FOUND OR v_row.quantity < v_item_count THEN
            RAISE EXCEPTION 'No tienes suficientes copias de una de las cartas seleccionadas';
          END IF;

          UPDATE public.edukard_inventory SET quantity = quantity - v_item_count, updated_at = NOW() WHERE id = v_row.inv_id;
          v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_row.cid, 'title', v_row.title, 'count', v_item_count));
          v_rar_selected := jsonb_set(
            v_rar_selected,
            ARRAY[v_row.rarity],
            to_jsonb(COALESCE((v_rar_selected ->> v_row.rarity)::INTEGER, 0) + v_item_count)
          );
        END LOOP;

        FOR v_rar IN SELECT unnest(ARRAY['common', 'rare', 'epic', 'legendary']) LOOP
          v_rar_needed := GREATEST(0, COALESCE((v_card.requirement_rarities ->> v_rar)::INTEGER, 0));
          IF COALESCE((v_rar_selected ->> v_rar)::INTEGER, 0) <> v_rar_needed THEN
            RAISE EXCEPTION 'La combinación de cartas seleccionadas no coincide con las rarezas exigidas';
          END IF;
        END LOOP;
      ELSE
        FOR v_rar IN SELECT unnest(ARRAY['common', 'rare', 'epic', 'legendary']) LOOP
          v_remaining := GREATEST(0, COALESCE((v_card.requirement_rarities ->> v_rar)::INTEGER, 0));
          IF v_remaining > 0 THEN
            FOR v_row IN
              SELECT inv.id AS inv_id, inv.quantity, c.id AS cid, c.title
              FROM public.edukard_inventory inv
              JOIN public.edukard_cards c ON c.id = inv.card_id
              WHERE inv.room_id = p_room_id
                AND inv.student_key = p_student_key
                AND inv.quantity > 0
                AND inv.card_id <> p_card_id
                AND c.kind = 'study'
                AND c.is_active = TRUE
                AND c.collection_id IN (SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id)
                AND (v_card.scope_collection_id IS NULL OR c.collection_id = v_card.scope_collection_id)
                AND c.rarity = v_rar
              ORDER BY inv.quantity DESC
              FOR UPDATE
            LOOP
              EXIT WHEN v_remaining <= 0;
              v_take := LEAST(v_row.quantity, v_remaining);
              UPDATE public.edukard_inventory SET quantity = quantity - v_take, updated_at = NOW() WHERE id = v_row.inv_id;
              v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_row.cid, 'title', v_row.title, 'count', v_take));
              v_remaining := v_remaining - v_take;
            END LOOP;
          END IF;
        END LOOP;
      END IF;
    END IF;

  ELSIF v_card.requirement_type IN ('rarity_count', 'collection_count') AND v_card.requirement_count > 0 THEN
    SELECT COALESCE(SUM(inv.quantity), 0) INTO v_remaining
    FROM public.edukard_inventory inv
    JOIN public.edukard_cards c ON c.id = inv.card_id
    WHERE inv.room_id = p_room_id
      AND inv.student_key = p_student_key
      AND inv.quantity > 0
      AND inv.card_id <> p_card_id
      AND c.kind = 'study'
      AND c.is_active = TRUE
      AND c.collection_id IN (SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id)
      AND (v_card.scope_collection_id IS NULL OR c.collection_id = v_card.scope_collection_id)
      AND (v_card.requirement_type <> 'rarity_count' OR c.rarity = v_card.requirement_rarity);

    IF v_remaining < v_card.requirement_count THEN
      RAISE EXCEPTION 'Necesitas % cartas de temario% para jugar esta carta (tienes %)',
        v_card.requirement_count,
        CASE
          WHEN v_card.scope_label IS NOT NULL AND TRIM(v_card.scope_label) <> '' THEN ' de ' || v_card.scope_label
          WHEN v_card.requirement_type = 'rarity_count' THEN ' (' || COALESCE(v_card.requirement_rarity, '') || ')'
          ELSE ''
        END,
        v_remaining;
    END IF;

    UPDATE public.edukard_inventory SET quantity = quantity - 1, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', 1));

    IF v_card.consume_requirements THEN
      IF p_sacrificed_cards IS NOT NULL AND jsonb_typeof(p_sacrificed_cards) = 'array' AND jsonb_array_length(p_sacrificed_cards) > 0 THEN
        v_selected_total := 0;
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_sacrificed_cards)
        LOOP
          v_item_card_id := (v_item ->> 'card_id')::UUID;
          v_item_count := GREATEST(0, COALESCE((v_item ->> 'count')::INTEGER, 0));
          IF v_item_count <= 0 OR v_item_card_id = p_card_id THEN CONTINUE; END IF;

          SELECT inv.id AS inv_id, inv.quantity, c.id AS cid, c.title
          INTO v_row
          FROM public.edukard_inventory inv
          JOIN public.edukard_cards c ON c.id = inv.card_id
          WHERE inv.room_id = p_room_id
            AND inv.student_key = p_student_key
            AND inv.card_id = v_item_card_id
            AND c.kind = 'study'
            AND c.is_active = TRUE
            AND c.collection_id IN (SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id)
            AND (v_card.scope_collection_id IS NULL OR c.collection_id = v_card.scope_collection_id)
            AND (v_card.requirement_type <> 'rarity_count' OR c.rarity = v_card.requirement_rarity)
          FOR UPDATE;

          IF NOT FOUND OR v_row.quantity < v_item_count THEN
            RAISE EXCEPTION 'No tienes suficientes copias de una de las cartas elegidas para sacrificar';
          END IF;

          UPDATE public.edukard_inventory SET quantity = quantity - v_item_count, updated_at = NOW() WHERE id = v_row.inv_id;
          v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_row.cid, 'title', v_row.title, 'count', v_item_count));
          v_selected_total := v_selected_total + v_item_count;
        END LOOP;

        IF v_selected_total <> v_card.requirement_count THEN
          RAISE EXCEPTION 'Debes seleccionar exactamente % cartas de temario para sacrificar (seleccionaste %)',
            v_card.requirement_count, v_selected_total;
        END IF;
      ELSE
        v_remaining := v_card.requirement_count;
        FOR v_row IN
          SELECT inv.id AS inv_id, inv.quantity, c.id AS cid, c.title
          FROM public.edukard_inventory inv
          JOIN public.edukard_cards c ON c.id = inv.card_id
          WHERE inv.room_id = p_room_id
            AND inv.student_key = p_student_key
            AND inv.quantity > 0
            AND inv.card_id <> p_card_id
            AND c.kind = 'study'
            AND c.is_active = TRUE
            AND c.collection_id IN (SELECT rc.collection_id FROM public.edukard_room_collections rc WHERE rc.room_id = p_room_id)
            AND (v_card.scope_collection_id IS NULL OR c.collection_id = v_card.scope_collection_id)
            AND (v_card.requirement_type <> 'rarity_count' OR c.rarity = v_card.requirement_rarity)
          ORDER BY inv.quantity DESC,
            CASE c.rarity WHEN 'common' THEN 1 WHEN 'rare' THEN 2 WHEN 'epic' THEN 3 ELSE 4 END ASC
          FOR UPDATE
        LOOP
          EXIT WHEN v_remaining <= 0;
          v_take := LEAST(v_row.quantity, v_remaining);
          UPDATE public.edukard_inventory SET quantity = quantity - v_take, updated_at = NOW() WHERE id = v_row.inv_id;
          v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_row.cid, 'title', v_row.title, 'count', v_take));
          v_remaining := v_remaining - v_take;
        END LOOP;
      END IF;
    END IF;

  ELSE
    UPDATE public.edukard_inventory SET quantity = quantity - 1, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', 1));
  END IF;

  -- Descontar coste en monedas si la carta lo exige
  IF v_coin_cost > 0 THEN
    UPDATE public.edukard_wallets
    SET coins = coins - v_coin_cost,
        updated_at = NOW()
    WHERE id = v_wallet.id;

    INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, source_ref_id, note)
    VALUES (p_room_id, p_student_key, -v_coin_cost, 'card_play_cost', NULL, 'Coste al jugar privilegio: ' || v_card.title);
  END IF;

  -- Efecto automático de monedas o validación docente
  IF v_card.effect_type = 'coins' AND COALESCE(v_card.effect_coins, 0) > 0 THEN
    v_auto_coins_awarded := v_card.effect_coins;
    v_wallet := public.edukard_ensure_wallet(p_room_id, p_student_key, p_student_name, NULL);

    UPDATE public.edukard_wallets
    SET coins = coins + v_auto_coins_awarded,
        total_coins_earned = total_coins_earned + v_auto_coins_awarded,
        updated_at = NOW()
    WHERE id = v_wallet.id;

    INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, source_ref_id, note)
    VALUES (p_room_id, p_student_key, v_auto_coins_awarded, 'card_effect', NULL, 'Carta de privilegio: ' || v_card.title);

    v_final_status := 'approved';
  ELSE
    v_final_status := CASE WHEN v_card.requires_teacher_validation THEN 'pending' ELSE 'approved' END;
  END IF;

  INSERT INTO public.edukard_redemptions (
    room_id, student_key, student_name, card_id, card_title, card_rarity,
    status, flash_passed, consumed_summary, coins_spent,
    target_teacher_id, scope_label, effect_type, refunded, resolved_at
  )
  VALUES (
    p_room_id,
    p_student_key,
    COALESCE(NULLIF(TRIM(p_student_name), ''), 'Alumno'),
    v_card.id,
    v_card.title,
    v_card.rarity,
    v_final_status,
    v_effective_flash_passed,
    v_consumed,
    v_coin_cost,
    v_card.teacher_id,
    v_card.scope_label,
    COALESCE(v_card.effect_type, 'manual'),
    FALSE,
    CASE WHEN v_final_status = 'approved' THEN NOW() ELSE NULL END
  )
  RETURNING * INTO v_redemption;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'flash_failed', FALSE,
    'redemption', to_jsonb(v_redemption),
    'consumed', v_consumed,
    'coins_awarded', v_auto_coins_awarded,
    'coins_spent', v_coin_cost
  );
END;
$$;

-- 4. Actualizar edukard_resolve_redemption para reembolsar también coins_spent al rechazar
CREATE OR REPLACE FUNCTION public.edukard_resolve_redemption(
  p_redemption_id UUID,
  p_status TEXT,
  p_teacher_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_red public.edukard_redemptions;
  v_item JSONB;
  v_item_card_id UUID;
  v_item_count INTEGER;
  v_refunded_count INTEGER := 0;
  v_refunded_coins INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión';
  END IF;

  IF p_status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Estado inválido';
  END IF;

  SELECT * INTO v_red FROM public.edukard_redemptions WHERE id = p_redemption_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud de canje no encontrada';
  END IF;

  IF NOT public.edukard_can_edit_room(v_red.room_id, v_uid) THEN
    RAISE EXCEPTION 'No tienes permiso para validar canjes en esta gamificación';
  END IF;

  IF v_red.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', TRUE, 'already_resolved', TRUE, 'status', v_red.status);
  END IF;

  IF p_status = 'rejected' AND NOT COALESCE(v_red.refunded, FALSE) THEN
    IF v_red.consumed_summary IS NOT NULL AND jsonb_typeof(v_red.consumed_summary) = 'array' THEN
      FOR v_item IN SELECT * FROM jsonb_array_elements(v_red.consumed_summary)
      LOOP
        v_item_count := GREATEST(0, COALESCE((v_item ->> 'count')::INTEGER, 0));
        IF v_item_count <= 0 THEN CONTINUE; END IF;

        v_item_card_id := NULL;
        IF (v_item ->> 'card_id') IS NOT NULL AND (v_item ->> 'card_id') <> '' THEN
          v_item_card_id := (v_item ->> 'card_id')::UUID;
        ELSIF (v_item ->> 'title') = v_red.card_title THEN
          v_item_card_id := v_red.card_id;
        END IF;

        IF v_item_card_id IS NOT NULL THEN
          INSERT INTO public.edukard_inventory (room_id, student_key, card_id, quantity, ever_owned, updated_at)
          VALUES (v_red.room_id, v_red.student_key, v_item_card_id, v_item_count, TRUE, NOW())
          ON CONFLICT (room_id, student_key, card_id) DO UPDATE
            SET quantity = public.edukard_inventory.quantity + v_item_count,
                updated_at = NOW();
          v_refunded_count := v_refunded_count + v_item_count;
        END IF;
      END LOOP;
    END IF;

    IF v_refunded_count = 0 THEN
      INSERT INTO public.edukard_inventory (room_id, student_key, card_id, quantity, ever_owned, updated_at)
      VALUES (v_red.room_id, v_red.student_key, v_red.card_id, 1, TRUE, NOW())
      ON CONFLICT (room_id, student_key, card_id) DO UPDATE
        SET quantity = public.edukard_inventory.quantity + 1,
            updated_at = NOW();
      v_refunded_count := 1;
    END IF;

    -- Reembolsar monedas si el privilegio tenía coin_cost > 0
    v_refunded_coins := GREATEST(0, COALESCE(v_red.coins_spent, 0));
    IF v_refunded_coins > 0 THEN
      UPDATE public.edukard_wallets
      SET coins = coins + v_refunded_coins,
          updated_at = NOW()
      WHERE room_id = v_red.room_id AND student_key = v_red.student_key;

      INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, source_ref_id, note)
      VALUES (v_red.room_id, v_red.student_key, v_refunded_coins, 'card_play_refund', NULL, 'Reembolso de canje rechazado: ' || v_red.card_title);
    END IF;
  END IF;

  UPDATE public.edukard_redemptions
  SET status = p_status,
      teacher_note = COALESCE(NULLIF(TRIM(p_teacher_note), ''), teacher_note),
      refunded = CASE WHEN p_status = 'rejected' THEN TRUE ELSE refunded END,
      resolved_at = NOW()
  WHERE id = p_redemption_id;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'status', p_status,
    'refunded_copies', v_refunded_count,
    'refunded_coins', v_refunded_coins
  );
END;
$$;
