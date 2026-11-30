-- ============================================================================
-- Magrana Edukard v6 — Requisitos combinados por rareza (ej. 2 Comunes + 1 Legendaria)
-- + Validación server-side de Pregunta Flash desde edukard_questions
-- ============================================================================

-- 1. Añadir columna requirement_rarities a edukard_cards
ALTER TABLE public.edukard_cards
  ADD COLUMN IF NOT EXISTS requirement_rarities JSONB DEFAULT NULL;

-- 2. Ampliar el CHECK de requirement_type si existe, para permitir 'rarity_mix'
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  SELECT c.conname INTO v_conname
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'edukard_cards'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%requirement_type%';

  IF v_conname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.edukard_cards DROP CONSTRAINT %I', v_conname);
  END IF;

  ALTER TABLE public.edukard_cards
    ADD CONSTRAINT edukard_cards_requirement_type_check
    CHECK (requirement_type IN (
      'none',
      'same_card_copies',
      'specific_card_copies',
      'rarity_count',
      'collection_count',
      'rarity_mix'
    ));
END $$;

-- 3. Actualizar edukard_play_card para validar 'rarity_mix' y p_flash_question_id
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

  -- Validación server-side de Pregunta Flash desde Banco de Preguntas (v5/v6) o carta legacy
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

  -- Si falla la Pregunta Flash -> se destruye la carta jugada sin efecto ni sacrificio de temario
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
      status, flash_passed, consumed_summary, teacher_note,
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
      'coins_awarded', 0
    );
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
    -- Comprobar disponibilidad para cada rareza exigida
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
    status, flash_passed, consumed_summary,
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
    'coins_awarded', v_auto_coins_awarded
  );
END;
$$;
