export interface ControlTimeSlot {
  start: string;
  end: string;
}

export interface ControlTerm {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface ControlHoliday {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string;  // YYYY-MM-DD
}

export interface ControlCourse {
  id: string;
  name: string;
  terms: ControlTerm[];
  holidays: ControlHoliday[];
}

export interface ControlClassInfo {
  id: string;
  name: string;
  subject: string;
  courseId?: string | null;
  level?: string | null;
  schedule?: Record<string, ControlTimeSlot[]> | null;
}

export interface CalendarEconomyResult {
  hasSchedule: boolean;
  usedDefaultTerms: boolean;
  scheduleSummary: string;
  weeklyClassDays: number;
  weeklyHours: number;
  rangeStart: string | null;
  rangeEnd: string | null;
  rawClassDays: number;
  rawClassHours: number;
  rawActiveWeeks: number;
  holidayDaysSkipped: number;
  holidaysMatchedNames: string[];
  effectiveWeeks: number;
  effectiveClassDays: number;
}

const DAYS_MAP: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

const DAY_SHORT: Record<string, string> = {
  lunes: 'L',
  martes: 'M',
  miercoles: 'X',
  jueves: 'J',
  viernes: 'V',
  sabado: 'S',
  domingo: 'D',
};

const DAY_ORDER = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

function normalizeDayName(d: string): string {
  return String(d || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function parseIsoNoon(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return null;
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getIsoWeekKey(d: Date): string {
  // Lunes como inicio de semana para agrupar semanas reales con clase
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
  const dow = (copy.getDay() + 6) % 7; // 0 = lunes .. 6 = domingo
  copy.setDate(copy.getDate() - dow);
  return toIsoDate(copy);
}

function slotHours(slot: ControlTimeSlot): number {
  if (!slot?.start || !slot?.end) return 1;
  const [sh, sm] = slot.start.split(':').map(Number);
  const [eh, em] = slot.end.split(':').map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(eh)) return 1;
  const diffMin = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
  return diffMin > 0 ? Math.max(0.5, Math.round((diffMin / 60) * 10) / 10) : 1;
}

export function getDefaultSchoolTerms(now: Date = new Date()): ControlTerm[] {
  const startYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  const nextYear = startYear + 1;
  return [
    { id: `default-q1`, name: '1º Trimestre', startDate: `${startYear}-09-15`, endDate: `${startYear}-12-22` },
    { id: `default-q2`, name: '2º Trimestre', startDate: `${nextYear}-01-08`, endDate: `${nextYear}-03-26` },
    { id: `default-q3`, name: '3º Trimestre', startDate: `${nextYear}-04-05`, endDate: `${nextYear}-06-23` },
  ];
}

export function formatShortEsDate(iso: string | null): string {
  if (!iso) return '—';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function computeCalendarEconomy(params: {
  cls: ControlClassInfo | null;
  course: ControlCourse | null;
  scope: 'remaining' | 'full_course' | string; // 'remaining' | 'full_course' | termId
  extraWeeksOff: number; // FP Dual + recuperaciones/bajas
  now?: Date;
}): CalendarEconomyResult {
  const { cls, course, scope, extraWeeksOff, now = new Date() } = params;
  const schedule = cls?.schedule && typeof cls.schedule === 'object' ? cls.schedule : {};

  // Normalizar horario por número de día (0..6)
  const hoursByDow = new Map<number, number>();
  const activeDayNames: string[] = [];

  for (const [rawDay, slots] of Object.entries(schedule)) {
    if (!Array.isArray(slots) || slots.length === 0) continue;
    const norm = normalizeDayName(rawDay);
    const dow = DAYS_MAP[norm];
    if (dow === undefined) continue;
    const h = slots.reduce((sum, s) => sum + slotHours(s), 0);
    hoursByDow.set(dow, (hoursByDow.get(dow) || 0) + h);
    if (!activeDayNames.includes(norm)) activeDayNames.push(norm);
  }

  activeDayNames.sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b));
  const weeklyClassDays = hoursByDow.size;
  const weeklyHours = Math.round(
    Array.from(hoursByDow.values()).reduce((a, b) => a + b, 0) * 10
  ) / 10;
  const hasSchedule = weeklyClassDays > 0;
  const scheduleSummary = hasSchedule
    ? `${activeDayNames.map((d) => DAY_SHORT[d] || d).join(', ')} · ${weeklyClassDays} ${
        weeklyClassDays === 1 ? 'día' : 'días'
      }/sem (${weeklyHours} h/sem)`
    : 'Sin horario configurado en Magrana Control';

  const rawTerms =
    course?.terms && course.terms.length > 0 ? course.terms : getDefaultSchoolTerms(now);
  const usedDefaultTerms = !(course?.terms && course.terms.length > 0);
  const holidays = course?.holidays || [];

  const targetTerms =
    scope === 'remaining' || scope === 'full_course'
      ? rawTerms
      : rawTerms.filter((t) => t.id === scope);

  const todayIso = toIsoDate(now);
  const activeWeeksSet = new Set<string>();
  const seenDates = new Set<string>();
  const matchedHolidayNames = new Set<string>();

  let rawClassDays = 0;
  let rawClassHours = 0;
  let holidayDaysSkipped = 0;
  let rangeStart: string | null = null;
  let rangeEnd: string | null = null;

  if (hasSchedule) {
    for (const term of targetTerms) {
      const startObj = parseIsoNoon(term.startDate);
      const endObj = parseIsoNoon(term.endDate);
      if (!startObj || !endObj || startObj > endObj) continue;

      const effectiveStartIso =
        scope === 'remaining' && todayIso > term.startDate ? todayIso : term.startDate;
      const cur = parseIsoNoon(effectiveStartIso);
      if (!cur || cur > endObj) continue;

      if (!rangeStart || effectiveStartIso < rangeStart) rangeStart = effectiveStartIso;
      if (!rangeEnd || term.endDate > rangeEnd) rangeEnd = term.endDate;

      while (cur <= endObj) {
        const dayIso = toIsoDate(cur);
        if (!seenDates.has(dayIso)) {
          seenDates.add(dayIso);
          const dow = cur.getDay();
          const dayHours = hoursByDow.get(dow) || 0;
          if (dayHours > 0) {
            const matchedHoliday = holidays.find(
              (h) => h.startDate && dayIso >= h.startDate && dayIso <= (h.endDate || h.startDate)
            );
            if (matchedHoliday) {
              holidayDaysSkipped += 1;
              if (matchedHoliday.name) matchedHolidayNames.add(matchedHoliday.name);
            } else {
              rawClassDays += 1;
              rawClassHours += dayHours;
              activeWeeksSet.add(getIsoWeekKey(cur));
            }
          }
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
  }

  const rawActiveWeeks = activeWeeksSet.size;
  const safeExtraOff = Math.max(0, Number(extraWeeksOff) || 0);
  const effectiveWeeks = Math.max(1, rawActiveWeeks - safeExtraOff);
  const ratio = rawActiveWeeks > 0 ? Math.max(0, rawActiveWeeks - safeExtraOff) / rawActiveWeeks : 0;
  const effectiveClassDays = Math.max(1, Math.round(rawClassDays * ratio));

  return {
    hasSchedule,
    usedDefaultTerms,
    scheduleSummary,
    weeklyClassDays,
    weeklyHours,
    rangeStart,
    rangeEnd,
    rawClassDays,
    rawClassHours: Math.round(rawClassHours * 10) / 10,
    rawActiveWeeks,
    holidayDaysSkipped,
    holidaysMatchedNames: Array.from(matchedHolidayNames),
    effectiveWeeks,
    effectiveClassDays,
  };
}
