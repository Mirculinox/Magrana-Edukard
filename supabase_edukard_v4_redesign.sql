-- ============================================================================
-- MAGRANA EDUKARD v4 — Rediseño integral de lógica, economía y co-edición
-- Ejecutar en Supabase SQL Editor (idempotente, seguro sobre v1/v2/v3)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Nuevas columnas en edukard_cards y edukard_redemptions
-- ----------------------------------------------------------------------------
ALTER TABLE public.edukard_cards
  ADD COLUMN IF NOT EXISTS scope_collection_id UUID NULL REFERENCES public.edukard_collections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS scope_label TEXT NULL,
  ADD COLUMN IF NOT EXISTS effect_type TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS effect_coins INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'edukard_cards_effect_type_check'
  ) THEN
    ALTER TABLE public.edukard_cards
      ADD CONSTRAINT edukard_cards_effect_type_check CHECK (effect_type IN ('manual', 'coins'));
  END IF;
END $$;

ALTER TABLE public.edukard_redemptions
  ADD COLUMN IF NOT EXISTS target_teacher_id UUID NULL,
  ADD COLUMN IF NOT EXISTS scope_label TEXT NULL,
  ADD COLUMN IF NOT EXISTS effect_type TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS refunded BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_edukard_cards_scope_collection ON public.edukard_cards(scope_collection_id);
CREATE INDEX IF NOT EXISTS idx_edukard_redemptions_target_teacher ON public.edukard_redemptions(room_id, target_teacher_id);

-- Backfill de cartas de monedas ya creadas con los títulos por defecto
UPDATE public.edukard_cards
SET effect_type = 'coins',
    effect_coins = 20,
    requires_teacher_validation = FALSE
WHERE kind = 'privilege' AND effect_type = 'manual' AND title ILIKE '%+20%';

UPDATE public.edukard_cards
SET effect_type = 'coins',
    effect_coins = 30,
    requires_teacher_validation = FALSE
WHERE kind = 'privilege' AND effect_type = 'manual' AND title ILIKE '%+30%';

UPDATE public.edukard_cards
SET effect_type = 'coins',
    effect_coins = 45,
    requires_teacher_validation = FALSE
WHERE kind = 'privilege' AND effect_type = 'manual' AND title ILIKE '%+45%';

-- ----------------------------------------------------------------------------
-- 2. Endurecimiento de políticas RLS para co-editores y dueños
-- ----------------------------------------------------------------------------
-- Salas: el dueño puede hacer todo (incl. DELETE); co-editores solo UPDATE (no DELETE)
DROP POLICY IF EXISTS "edukard_rooms_teacher_write" ON public.edukard_rooms;
DROP POLICY IF EXISTS "edukard_rooms_owner_all" ON public.edukard_rooms;
DROP POLICY IF EXISTS "edukard_rooms_collab_update" ON public.edukard_rooms;

CREATE POLICY "edukard_rooms_owner_all" ON public.edukard_rooms
  FOR ALL
  USING (auth.uid() = teacher_id)
  WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "edukard_rooms_collab_update" ON public.edukard_rooms
  FOR UPDATE
  USING (public.edukard_can_edit_room(id, auth.uid()))
  WITH CHECK (public.edukard_can_edit_room(id, auth.uid()));

-- Cartas: cada docente solo edita/borra sus propias cartas (o el dueño de la sala las cartas de su sala)
-- Los co-editores pueden INSERT nuevas cartas en la sala, pero NO borrar/modificar privilegios creados por otro co-editor.
DROP POLICY IF EXISTS "edukard_cards_teacher_write" ON public.edukard_cards;
DROP POLICY IF EXISTS "edukard_cards_insert_policy" ON public.edukard_cards;
DROP POLICY IF EXISTS "edukard_cards_update_policy" ON public.edukard_cards;
DROP POLICY IF EXISTS "edukard_cards_delete_policy" ON public.edukard_cards;

CREATE POLICY "edukard_cards_insert_policy" ON public.edukard_cards
  FOR INSERT
  WITH CHECK (
    auth.uid() = teacher_id
    AND (
      room_id IS NULL
      OR public.edukard_can_edit_room(room_id, auth.uid())
    )
  );

CREATE POLICY "edukard_cards_update_policy" ON public.edukard_cards
  FOR UPDATE
  USING (
    auth.uid() = teacher_id
    OR (
      room_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.edukard_rooms r WHERE r.id = room_id AND r.teacher_id = auth.uid())
    )
  )
  WITH CHECK (
    auth.uid() = teacher_id
    OR (
      room_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.edukard_rooms r WHERE r.id = room_id AND r.teacher_id = auth.uid())
    )
  );

CREATE POLICY "edukard_cards_delete_policy" ON public.edukard_cards
  FOR DELETE
  USING (
    auth.uid() = teacher_id
    OR (
      room_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.edukard_rooms r WHERE r.id = room_id AND r.teacher_id = auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 3. RPC: Vincular clase de Magrana Control (SOLO dueño o co-editor aceptado)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.edukard_link_class_by_id(
  p_class_id TEXT,
  p_room_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_room public.edukard_rooms;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión';
  END IF;

  SELECT * INTO v_room
  FROM public.edukard_rooms
  WHERE id = p_room_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'La gamificación no existe o está inactiva';
  END IF;

  IF NOT public.edukard_can_edit_room(v_room.id, v_uid) THEN
    RAISE EXCEPTION 'Solo el creador o un co-editor invitado puede vincular clases a esta gamificación';
  END IF;

  INSERT INTO public.edukard_class_links (class_id, room_id, teacher_id)
  VALUES (p_class_id, v_room.id, v_uid)
  ON CONFLICT (class_id) DO UPDATE
    SET room_id = EXCLUDED.room_id,
        teacher_id = EXCLUDED.teacher_id;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'class_id', p_class_id,
    'room_id', v_room.id,
    'room_code', v_room.code,
    'room_title', v_room.title
  );
END;
$$;

-- Actualizar también edukard_link_class_by_code para exigir permisos de edición (cierra agujero PIN público)
CREATE OR REPLACE FUNCTION public.edukard_link_class_by_code(
  p_class_id TEXT,
  p_room_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_room public.edukard_rooms;
  v_clean_code TEXT := UPPER(TRIM(COALESCE(p_room_code, '')));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión';
  END IF;

  SELECT * INTO v_room
  FROM public.edukard_rooms
  WHERE UPPER(code) = v_clean_code AND is_active = TRUE
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No existe ninguna gamificación activa con ese código';
  END IF;

  IF NOT public.edukard_can_edit_room(v_room.id, v_uid) THEN
    RAISE EXCEPTION 'Solo el creador o un co-editor invitado puede vincular una clase a esta gamificación. Pide al creador que te invite con tu código MGR.';
  END IF;

  RETURN public.edukard_link_class_by_id(p_class_id, v_room.id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. RPC: Otorgar monedas BLINDADA contra abusos desde consola del alumno
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.edukard_award_coins(
  p_room_id UUID,
  p_student_key TEXT,
  p_student_name TEXT,
  p_amount INTEGER,
  p_source TEXT,
  p_source_ref_id TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL,
  p_magrana_student_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_is_service BOOLEAN := (v_role = 'service_role');
  v_is_editor BOOLEAN := FALSE;
  v_room public.edukard_rooms;
  v_wallet public.edukard_wallets;
  v_inserted_id UUID;
  v_max_rule INTEGER;
  v_clean_amount INTEGER := p_amount;
BEGIN
  IF p_amount IS NULL OR p_amount = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'zero_amount');
  END IF;

  SELECT * INTO v_room FROM public.edukard_rooms WHERE id = p_room_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'room_not_found');
  END IF;

  IF NOT v_is_service THEN
    IF v_uid IS NOT NULL THEN
      v_is_editor := public.edukard_can_edit_room(p_room_id, v_uid);
    END IF;

    IF NOT v_is_editor THEN
      -- Desde frontend de alumno (anon o alumno autenticado), SOLO permitir fuentes automáticas
      -- válidas con source_ref_id obligatorio (idempotente) y tope <= reward_rules[source].
      IF p_source NOT IN ('actimagen', 'examenes', 'colab') THEN
        RAISE EXCEPTION 'No tienes permiso para otorgar monedas manualmente';
      END IF;
      IF p_source_ref_id IS NULL OR TRIM(p_source_ref_id) = '' THEN
        RAISE EXCEPTION 'Referencia obligatoria para recompensas automáticas';
      END IF;
      v_max_rule := GREATEST(0, COALESCE((v_room.reward_rules ->> p_source)::INTEGER, 0));
      IF v_max_rule <= 0 OR v_clean_amount <= 0 THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'rule_disabled');
      END IF;
      IF v_clean_amount > v_max_rule THEN
        v_clean_amount := v_max_rule;
      END IF;
    END IF;
  END IF;

  v_wallet := public.edukard_ensure_wallet(p_room_id, p_student_key, p_student_name, p_magrana_student_id);

  IF p_source_ref_id IS NOT NULL THEN
    INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, source_ref_id, note)
    VALUES (p_room_id, p_student_key, v_clean_amount, p_source, p_source_ref_id, p_note)
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_inserted_id;

    IF v_inserted_id IS NULL THEN
      RETURN jsonb_build_object('ok', true, 'duplicate', true, 'coins', v_wallet.coins);
    END IF;
  ELSE
    INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, source_ref_id, note)
    VALUES (p_room_id, p_student_key, v_clean_amount, p_source, NULL, p_note);
  END IF;

  UPDATE public.edukard_wallets
  SET coins = GREATEST(0, coins + v_clean_amount),
      total_coins_earned = total_coins_earned + GREATEST(0, v_clean_amount),
      updated_at = NOW()
  WHERE id = v_wallet.id
  RETURNING * INTO v_wallet;

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'coins', v_wallet.coins);
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC: Abrir sobre por colección específica o Mixto (equilibrado y sin duplicados en el mismo sobre)
-- ----------------------------------------------------------------------------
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

  -- Si se pidió una colección concreta, comprobar que esté vinculada a la sala
  IF p_collection_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.edukard_room_collections rc
      WHERE rc.room_id = p_room_id AND rc.collection_id = p_collection_id
    ) THEN
      RAISE EXCEPTION 'Esa colección no está activa en esta gamificación';
    END IF;
  END IF;

  -- Exigir al menos 1 carta de temario activa en el sobre elegido (evita sobres solo de privilegios inutilizables)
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

  -- Contar privilegios compatibles con el sobre elegido (globales + específicos de la colección)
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

  -- Ratio equilibrado independiente del tamaño de las colecciones:
  -- Cada ranura tiene ~22% de probabilidad de ser Privilegio (máx. 1 privilegio por sobre para que nunca se inunden ni desaparezcan)
  -- y ~78% de ser Temario. Además evita repetir el mismo card_id dentro del mismo sobre si hay suficientes cartas.
  FOR i IN 1..v_room.cards_per_pack LOOP
    v_roll := random();
    IF v_roll < 0.04 THEN
      v_target_rarity := 'legendary';
    ELSIF v_roll < 0.15 THEN
      v_target_rarity := 'epic';
    ELSIF v_roll < 0.40 THEN
      v_target_rarity := 'rare';
    ELSE
      v_target_rarity := 'common';
    END IF;

    v_want_privilege := (v_priv_pool_count > 0 AND v_priv_drawn_in_pack = 0 AND random() < 0.24);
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

    -- Si no salió privilegio, elegir carta de temario de la rareza sorteada (sin repetir en el mismo sobre)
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

    -- Fallback 1: cualquier rareza de temario no repetida en el sobre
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

    -- Fallback 2: si el pool tiene menos cartas que cards_per_pack, permitir repetida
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

-- ----------------------------------------------------------------------------
-- 6. RPC: Jugar carta con:
--   - Validación server-side de Pregunta Flash (si falla, se DESTRUYE la carta sin efecto ni sacrificio de temario)
--   - Sacrificio personalizable por el alumno (p_sacrificed_cards) + fallback inteligente (repetidas y menor rareza primero)
--   - Restricción a colecciones activas (y a scope_collection_id si el privilegio es de una asignatura concreta)
--   - Acreditación AUTOMÁTICA instantánea en cartas effect_type = 'coins'
--   - Guardado de card_id en consumed_summary para reembolso exacto si el profe rechaza
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.edukard_play_card(UUID, TEXT, TEXT, UUID, BOOLEAN);
DROP FUNCTION IF EXISTS public.edukard_play_card(UUID, TEXT, TEXT, UUID, BOOLEAN, UUID, INTEGER, JSONB);

CREATE OR REPLACE FUNCTION public.edukard_play_card(
  p_room_id UUID,
  p_student_key TEXT,
  p_student_name TEXT,
  p_card_id UUID,
  p_flash_passed BOOLEAN DEFAULT FALSE,
  p_flash_card_id UUID DEFAULT NULL,
  p_flash_selected_index INTEGER DEFAULT NULL,
  p_sacrificed_cards JSONB DEFAULT NULL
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

  -- Validación server-side de la Pregunta Flash si se envió carta y respuesta
  IF p_flash_card_id IS NOT NULL AND p_flash_selected_index IS NOT NULL THEN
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

  -- REGLA DE RIESGO REAL: si el alumno falla la Pregunta Flash, la carta jugada se DESTRUYE sin hacer su efecto
  -- (las cartas de temario seleccionadas NO se sacrifican).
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
    UPDATE public.edukard_inventory
    SET quantity = quantity - v_take, updated_at = NOW()
    WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object(
      'card_id', v_card.id,
      'title', v_card.title,
      'count', v_take
    ));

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

  ELSIF v_card.requirement_type IN ('rarity_count', 'collection_count') AND v_card.requirement_count > 0 THEN
    -- Comprobar copias disponibles SOLO en colecciones activas de esta sala (y de scope_collection_id si aplica)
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

    -- Destruir la carta jugada
    UPDATE public.edukard_inventory SET quantity = quantity - 1, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', 1));

    IF v_card.consume_requirements THEN
      -- Opción A: el alumno validó/personalizó la selección exacta de cartas a sacrificar
      IF p_sacrificed_cards IS NOT NULL AND jsonb_typeof(p_sacrificed_cards) = 'array' AND jsonb_array_length(p_sacrificed_cards) > 0 THEN
        v_selected_total := 0;
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_sacrificed_cards)
        LOOP
          v_item_card_id := (v_item ->> 'card_id')::UUID;
          v_item_count := GREATEST(0, COALESCE((v_item ->> 'count')::INTEGER, 0));
          IF v_item_count <= 0 OR v_item_card_id = p_card_id THEN
            CONTINUE;
          END IF;

          SELECT inv.id AS inv_id, inv.quantity, c.title, c.kind, c.rarity, c.collection_id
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
            RAISE EXCEPTION 'Selección de cartas a sacrificar no válida o sin copias suficientes';
          END IF;

          UPDATE public.edukard_inventory
          SET quantity = quantity - v_item_count, updated_at = NOW()
          WHERE id = v_row.inv_id;

          v_consumed := v_consumed || jsonb_build_array(jsonb_build_object(
            'card_id', v_item_card_id,
            'title', v_row.title,
            'count', v_item_count
          ));
          v_selected_total := v_selected_total + v_item_count;
        END LOOP;

        IF v_selected_total <> v_card.requirement_count THEN
          RAISE EXCEPTION 'Debes seleccionar exactamente % cartas de temario para sacrificar (seleccionaste %)',
            v_card.requirement_count, v_selected_total;
        END IF;
      ELSE
        -- Opción B: fallback automático inteligente (prioriza repetidas qty > 1 y menor rareza: common -> rare -> epic -> legendary)
        v_needed := v_card.requirement_count;
        FOR v_row IN
          SELECT inv.id AS inv_id, inv.card_id, inv.quantity, c.title,
                 CASE c.rarity
                   WHEN 'common' THEN 1
                   WHEN 'rare' THEN 2
                   WHEN 'epic' THEN 3
                   ELSE 4
                 END AS rarity_rank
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
          ORDER BY (CASE WHEN inv.quantity > 1 THEN 0 ELSE 1 END) ASC, rarity_rank ASC, inv.quantity DESC, inv.updated_at ASC
        LOOP
          EXIT WHEN v_needed <= 0;
          v_take := LEAST(
            CASE WHEN v_row.quantity > 1 THEN v_row.quantity - 1 ELSE v_row.quantity END,
            v_needed
          );
          IF v_take <= 0 THEN v_take := LEAST(v_row.quantity, v_needed); END IF;
          UPDATE public.edukard_inventory SET quantity = quantity - v_take, updated_at = NOW() WHERE id = v_row.inv_id;
          v_consumed := v_consumed || jsonb_build_array(jsonb_build_object(
            'card_id', v_row.card_id,
            'title', v_row.title,
            'count', v_take
          ));
          v_needed := v_needed - v_take;
        END LOOP;

        -- Segunda pasada por si faltaran unidades tras preservar la última copia en primera pasada
        IF v_needed > 0 THEN
          FOR v_row IN
            SELECT inv.id AS inv_id, inv.card_id, inv.quantity, c.title,
                   CASE c.rarity WHEN 'common' THEN 1 WHEN 'rare' THEN 2 WHEN 'epic' THEN 3 ELSE 4 END AS rarity_rank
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
            ORDER BY rarity_rank ASC, inv.updated_at ASC
          LOOP
            EXIT WHEN v_needed <= 0;
            v_take := LEAST(v_row.quantity, v_needed);
            UPDATE public.edukard_inventory SET quantity = quantity - v_take, updated_at = NOW() WHERE id = v_row.inv_id;
            v_consumed := v_consumed || jsonb_build_array(jsonb_build_object(
              'card_id', v_row.card_id,
              'title', v_row.title,
              'count', v_take
            ));
            v_needed := v_needed - v_take;
          END LOOP;
        END IF;
      END IF;
    END IF;

  ELSE
    UPDATE public.edukard_inventory SET quantity = quantity - 1, updated_at = NOW() WHERE id = v_inv.id;
    v_consumed := v_consumed || jsonb_build_array(jsonb_build_object('card_id', v_card.id, 'title', v_card.title, 'count', 1));
  END IF;

  -- Si la carta es de efecto automático de monedas, acreditarla al instante sin requerir validación docente
  IF v_card.effect_type = 'coins' AND COALESCE(v_card.effect_coins, 0) > 0 THEN
    v_final_status := 'approved';
    v_auto_coins_awarded := v_card.effect_coins;
    v_wallet := public.edukard_ensure_wallet(p_room_id, p_student_key, p_student_name, NULL);

    UPDATE public.edukard_wallets
    SET coins = coins + v_auto_coins_awarded,
        total_coins_earned = total_coins_earned + v_auto_coins_awarded,
        updated_at = NOW()
    WHERE id = v_wallet.id;

    INSERT INTO public.edukard_coin_ledger (room_id, student_key, amount, source, note)
    VALUES (p_room_id, p_student_key, v_auto_coins_awarded, 'privilege_card', 'Carta jugada: ' || v_card.title);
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
    v_card.effect_type,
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

-- ----------------------------------------------------------------------------
-- 7. RPC: Resolver validación docente con REEMBOLSO ATÓMICO al rechazar
-- ----------------------------------------------------------------------------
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

  -- Si el docente rechaza un canje pendiente, devolver automáticamente las cartas destruidas al alumno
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

    -- Fallback si consumed_summary antiguo no tenía card_id para la carta principal
    IF v_refunded_count = 0 THEN
      INSERT INTO public.edukard_inventory (room_id, student_key, card_id, quantity, ever_owned, updated_at)
      VALUES (v_red.room_id, v_red.student_key, v_red.card_id, 1, TRUE, NOW())
      ON CONFLICT (room_id, student_key, card_id) DO UPDATE
        SET quantity = public.edukard_inventory.quantity + 1,
            updated_at = NOW();
      v_refunded_count := 1;
    END IF;
  END IF;

  UPDATE public.edukard_redemptions
  SET status = p_status,
      teacher_note = COALESCE(p_teacher_note, teacher_note),
      refunded = CASE WHEN p_status = 'rejected' THEN TRUE ELSE refunded END,
      resolved_at = NOW()
  WHERE id = p_redemption_id;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'status', p_status,
    'refunded_copies', v_refunded_count
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Actualizar edukard_clone_collection para copiar también requirement_rarity y effect_*
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.edukard_clone_collection(
  p_source_collection_id UUID,
  p_author_name TEXT DEFAULT 'Docente'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_src RECORD;
  v_new_col_id UUID;
  v_copied INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Debes iniciar sesión.');
  END IF;

  SELECT * INTO v_src
  FROM public.edukard_collections
  WHERE id = p_source_collection_id
    AND (is_public = true OR teacher_id = v_uid);

  IF v_src.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'La colección no existe o es privada.');
  END IF;

  INSERT INTO public.edukard_collections (
    teacher_id, title, subject, description, is_public, tags, author_name
  ) VALUES (
    v_uid,
    v_src.title,
    v_src.subject,
    v_src.description,
    true,
    COALESCE(v_src.tags, '{}'),
    COALESCE(NULLIF(TRIM(p_author_name), ''), 'Docente')
  )
  RETURNING id INTO v_new_col_id;

  INSERT INTO public.edukard_cards (
    teacher_id, collection_id, kind, title, summary, rarity, icon, color,
    flash_question, flash_options, flash_correct_index,
    requirement_type, requirement_rarity, requirement_count, consume_requirements,
    requires_teacher_validation, effect_type, effect_coins, is_active
  )
  SELECT
    v_uid, v_new_col_id, kind, title, summary, rarity, icon, color,
    flash_question, flash_options, flash_correct_index,
    requirement_type, requirement_rarity, requirement_count, consume_requirements,
    requires_teacher_validation, COALESCE(effect_type, 'manual'), COALESCE(effect_coins, 0), is_active
  FROM public.edukard_cards
  WHERE collection_id = p_source_collection_id;

  GET DIAGNOSTICS v_copied = ROW_COUNT;

  UPDATE public.edukard_collections
  SET downloads_count = COALESCE(downloads_count, 0) + 1
  WHERE id = p_source_collection_id;

  RETURN jsonb_build_object('ok', true, 'collection_id', v_new_col_id, 'cards_copied', v_copied);
END;
$$;
