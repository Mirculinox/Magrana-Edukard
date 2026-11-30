-- ============================================================================
-- Magrana Edukard v5 — Bancos de Preguntas Desacoplados (por Tema / Trimestre)
-- ============================================================================
-- Permite al docente gestionar sus propios Bancos de Preguntas en la barra
-- izquierda (ej. Tema 1, Tema 2, Tema 3...) y activar/desactivar qué bancos
-- alimentan las Preguntas Flash de cada gamificación en cada momento del curso.
-- ============================================================================

-- 1. Bancos / Paquetes de Preguntas del docente
CREATE TABLE IF NOT EXISTS public.edukard_question_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_edukard_question_banks_teacher
  ON public.edukard_question_banks (teacher_id);

-- 2. Preguntas individuales dentro de un banco
CREATE TABLE IF NOT EXISTS public.edukard_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id UUID NOT NULL REFERENCES public.edukard_question_banks(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_edukard_questions_bank
  ON public.edukard_questions (bank_id);

-- 3. Relación N:M entre Gamificaciones y Bancos de Preguntas activos
CREATE TABLE IF NOT EXISTS public.edukard_room_question_banks (
  room_id UUID NOT NULL REFERENCES public.edukard_rooms(id) ON DELETE CASCADE,
  bank_id UUID NOT NULL REFERENCES public.edukard_question_banks(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, bank_id)
);

CREATE INDEX IF NOT EXISTS idx_edukard_room_qbanks_room
  ON public.edukard_room_question_banks (room_id);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.edukard_question_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edukard_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edukard_room_question_banks ENABLE ROW LEVEL SECURITY;

-- Bancos: el docente gestiona los suyos; cualquiera puede leer bancos vinculados a una sala activa
DROP POLICY IF EXISTS "edukard_qbanks_owner_all" ON public.edukard_question_banks;
CREATE POLICY "edukard_qbanks_owner_all"
  ON public.edukard_question_banks
  FOR ALL
  USING (auth.uid() = teacher_id)
  WITH CHECK (auth.uid() = teacher_id);

DROP POLICY IF EXISTS "edukard_qbanks_public_read_linked" ON public.edukard_question_banks;
CREATE POLICY "edukard_qbanks_public_read_linked"
  ON public.edukard_question_banks
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.edukard_room_question_banks rqb
      JOIN public.edukard_rooms r ON r.id = rqb.room_id
      WHERE rqb.bank_id = edukard_question_banks.id
        AND r.is_active = TRUE
    )
  );

-- Preguntas: el docente gestiona las suyas; alumnos/público leen las de bancos activos en salas activas
DROP POLICY IF EXISTS "edukard_questions_owner_all" ON public.edukard_questions;
CREATE POLICY "edukard_questions_owner_all"
  ON public.edukard_questions
  FOR ALL
  USING (auth.uid() = teacher_id)
  WITH CHECK (auth.uid() = teacher_id);

DROP POLICY IF EXISTS "edukard_questions_public_read_linked" ON public.edukard_questions;
CREATE POLICY "edukard_questions_public_read_linked"
  ON public.edukard_questions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.edukard_room_question_banks rqb
      JOIN public.edukard_rooms r ON r.id = rqb.room_id
      WHERE rqb.bank_id = edukard_questions.bank_id
        AND r.is_active = TRUE
    )
  );

-- Enlaces Sala <-> Banco: lectura pública para salas activas; escritura para creador o co-editor aceptado
DROP POLICY IF EXISTS "edukard_room_qbanks_read" ON public.edukard_room_question_banks;
CREATE POLICY "edukard_room_qbanks_read"
  ON public.edukard_room_question_banks
  FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "edukard_room_qbanks_manage" ON public.edukard_room_question_banks;
CREATE POLICY "edukard_room_qbanks_manage"
  ON public.edukard_room_question_banks
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.edukard_rooms r
      WHERE r.id = edukard_room_question_banks.room_id
        AND (
          r.teacher_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.edukard_room_collaborators c
            WHERE c.room_id = r.id
              AND c.collaborator_id = auth.uid()
              AND c.status = 'accepted'
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.edukard_rooms r
      WHERE r.id = edukard_room_question_banks.room_id
        AND (
          r.teacher_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.edukard_room_collaborators c
            WHERE c.room_id = r.id
              AND c.collaborator_id = auth.uid()
              AND c.status = 'accepted'
          )
        )
    )
  );
