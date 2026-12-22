import type { EdukardWallet } from '../types/edukard';

export interface ControlStudentRosterRow {
  id: string;
  classId: string;
  className?: string;
  firstName: string;
  lastName: string;
  userAuthId?: string | null;
}

export interface MergedRoomStudent extends EdukardWallet {
  /** True si el alumno proviene de una clase vinculada de Control pero aún no ha entrado a Edukard */
  isPendingJoin: boolean;
  /** Clases vinculadas de Magrana Control en las que aparece matriculado */
  classIds: string[];
  classNames: string[];
}

/**
 * Calcula la clave canónica de alumno idéntica a `StudentRoom.tsx`:
 * prioriza `uid:<userAuthId>` para unificar al alumno entre varias clases vinculadas,
 * y usa `mag:<studentId>` como respaldo si aún no vinculó cuenta en el Portal.
 */
export function buildCanonicalStudentKey(row: {
  id: string;
  userAuthId?: string | null;
}): string {
  const uid = (row.userAuthId || '').trim();
  if (uid) return `uid:${uid}`;
  return `mag:${row.id}`;
}

export function formatControlStudentName(row: {
  firstName?: string;
  lastName?: string;
}): string {
  const full = `${row.firstName || ''} ${row.lastName || ''}`.trim();
  return full || 'Alumno sin nombre';
}

/**
 * Combina las carteras reales de `edukard_wallets` con el listado de alumnos
 * matriculados en las clases vinculadas de Magrana Control, sin duplicar nunca.
 */
export function mergeWalletsWithControlRoster(
  roomId: string,
  wallets: EdukardWallet[],
  roster: ControlStudentRosterRow[],
  startingCoins = 0
): MergedRoomStudent[] {
  const byKey = new Map<string, MergedRoomStudent>();
  const keyByMagranaId = new Map<string, string>();

  // 1. Insertar primero las carteras ya existentes en Edukard
  for (const w of wallets) {
    const merged: MergedRoomStudent = {
      ...w,
      isPendingJoin: false,
      classIds: [],
      classNames: [],
    };
    byKey.set(w.student_key, merged);
    if (w.magrana_student_id) {
      keyByMagranaId.set(w.magrana_student_id, w.student_key);
    }
  }

  // 2. Fusionar alumnos de las clases vinculadas de Magrana Control
  for (const row of roster) {
    const canonicalKey = buildCanonicalStudentKey(row);
    const magFallbackKey = `mag:${row.id}`;

    // Buscar si ya existe por canonicalKey, por mag:<id> o por magrana_student_id
    const matchedKey =
      (byKey.has(canonicalKey) && canonicalKey) ||
      (byKey.has(magFallbackKey) && magFallbackKey) ||
      keyByMagranaId.get(row.id) ||
      null;

    if (matchedKey) {
      const existing = byKey.get(matchedKey)!;
      if (row.classId && !existing.classIds.includes(row.classId)) {
        existing.classIds.push(row.classId);
      }
      if (row.className && !existing.classNames.includes(row.className)) {
        existing.classNames.push(row.className);
      }
      if (!existing.magrana_student_id) {
        existing.magrana_student_id = row.id;
      }
      continue;
    }

    // Alumno aún no ha entrado a Edukard: crear entrada lista para recibir monedas/cartas
    const virtualWallet: MergedRoomStudent = {
      id: `pending:${canonicalKey}`,
      room_id: roomId,
      student_key: canonicalKey,
      magrana_student_id: row.id,
      student_name: formatControlStudentName(row),
      coins: startingCoins,
      total_coins_earned: startingCoins,
      packs_opened: 0,
      isPendingJoin: true,
      classIds: row.classId ? [row.classId] : [],
      classNames: row.className ? [row.className] : [],
    };
    byKey.set(canonicalKey, virtualWallet);
    keyByMagranaId.set(row.id, canonicalKey);
  }

  // Ordenar: primero los que ya entraron (por monedas/nombre), luego los pendientes por orden alfabético
  return Array.from(byKey.values()).sort((a, b) => {
    if (a.isPendingJoin !== b.isPendingJoin) {
      return a.isPendingJoin ? 1 : -1;
    }
    if (!a.isPendingJoin && b.total_coins_earned !== a.total_coins_earned) {
      return b.total_coins_earned - a.total_coins_earned;
    }
    return a.student_name.localeCompare(b.student_name, 'es');
  });
}
