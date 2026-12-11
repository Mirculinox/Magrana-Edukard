import { Sparkles } from 'lucide-react';
import {
  computeCalendarEconomy,
  formatShortEsDate,
  type ControlClassInfo,
  type ControlCourse,
} from '../utils/calendarEconomy';
import type { EdukardCard, EdukardCollection, EdukardRoom } from '../types/edukard';

interface EdukardEconomyCalculatorCardProps {
  selectedRoom: EdukardRoom;
  editRoomPackCost: number;
  editRoomStartCoins: number;
  roomActiveCollections: EdukardCollection[];
  roomStudyCards: EdukardCard[];
  controlClasses: ControlClassInfo[];
  controlCourses: ControlCourse[];
  roomLinkedClassIds: Set<string>;
  calcMode: 'auto' | 'manual';
  setCalcMode: (m: 'auto' | 'manual') => void;
  calcSelectedClassId: string;
  setCalcSelectedClassId: (id: string) => void;
  calcScope: string;
  setCalcScope: (s: string) => void;
  calcDualWeeks: number;
  setCalcDualWeeks: (v: number) => void;
  calcRecoveryWeeks: number;
  setCalcRecoveryWeeks: (v: number) => void;
  calcWeeks: number;
  setCalcWeeks: (v: number) => void;
  calcSessionsPerWeek: number;
  setCalcSessionsPerWeek: (v: number) => void;
  calcCollections: number;
  setCalcCollections: (v: number) => void;
  calcColsOverride: boolean;
  setCalcColsOverride: (v: boolean) => void;
}

export function EdukardEconomyCalculatorCard({
  selectedRoom,
  editRoomPackCost,
  editRoomStartCoins,
  roomActiveCollections,
  roomStudyCards,
  controlClasses,
  controlCourses,
  roomLinkedClassIds,
  calcMode,
  setCalcMode,
  calcSelectedClassId,
  setCalcSelectedClassId,
  calcScope,
  setCalcScope,
  calcDualWeeks,
  setCalcDualWeeks,
  calcRecoveryWeeks,
  setCalcRecoveryWeeks,
  calcWeeks,
  setCalcWeeks,
  calcSessionsPerWeek,
  setCalcSessionsPerWeek,
  calcCollections,
  setCalcCollections,
  calcColsOverride,
  setCalcColsOverride,
}: EdukardEconomyCalculatorCardProps) {
  const packCost = Math.max(5, editRoomPackCost || 30);
  const startCoins = Math.max(0, editRoomStartCoins || 0);
  const activeColsCount = roomActiveCollections.length;
  const activeCardsCount = roomStudyCards.length;
  const safeCols = Math.max(1, calcCollections || 1);

  const avgCardsPerCol =
    activeColsCount > 0 && activeCardsCount > 0 ? activeCardsCount / activeColsCount : 16;
  const estimatedTotalCards =
    activeColsCount > 0 && safeCols === activeColsCount && activeCardsCount > 0
      ? activeCardsCount
      : Math.round(safeCols * avgCardsPerCol);
  const cardsPerPack = Math.max(1, selectedRoom.cards_per_pack || 3);
  const estimatedPacksNeeded = Math.max(
    1,
    Math.round(estimatedTotalCards * 1.125 * (3 / cardsPerPack))
  );
  const targetBudget = estimatedPacksNeeded * packCost;
  const colsInputLabel =
    activeColsCount > 0 && safeCols === activeColsCount && activeCardsCount > 0
      ? `Colecciones a jugar (${activeCardsCount} cartas reales)`
      : `Colecciones a jugar (≈${Math.round(avgCardsPerCol)} cartas c/u)`;

  const linkedControlClasses = controlClasses.filter(
    (c) => roomLinkedClassIds.has(c.id) || selectedRoom.magrana_class_id === c.id
  );
  const activeCalcClass =
    linkedControlClasses.find((c) => c.id === calcSelectedClassId) ||
    linkedControlClasses[0] ||
    null;
  const activeCalcCourse = activeCalcClass?.courseId
    ? controlCourses.find((co) => co.id === activeCalcClass.courseId) || null
    : null;

  const extraWeeksOff = Math.max(0, calcDualWeeks) + Math.max(0, calcRecoveryWeeks);
  const rawAutoEcon = activeCalcClass
    ? computeCalendarEconomy({
        cls: activeCalcClass,
        course: activeCalcCourse,
        scope: calcScope,
        extraWeeksOff,
      })
    : null;

  const fellBackToFullCourse =
    Boolean(rawAutoEcon?.hasSchedule) &&
    calcScope === 'remaining' &&
    (rawAutoEcon?.rawClassDays ?? 0) === 0;
  const autoEcon =
    fellBackToFullCourse && activeCalcClass
      ? computeCalendarEconomy({
          cls: activeCalcClass,
          course: activeCalcCourse,
          scope: 'full_course',
          extraWeeksOff,
        })
      : rawAutoEcon;

  const isUsingAutoCalendar =
    calcMode === 'auto' && Boolean(activeCalcClass && autoEcon?.hasSchedule);

  const effectiveWeeks =
    isUsingAutoCalendar && autoEcon ? autoEcon.effectiveWeeks : Math.max(1, calcWeeks || 1);
  const effectiveSessions =
    isUsingAutoCalendar && autoEcon
      ? autoEcon.effectiveClassDays
      : Math.max(1, effectiveWeeks * Math.max(1, calcSessionsPerWeek || 1));

  const netCoinsNeeded = Math.max(0, targetBudget - startCoins);
  const recWeeklyCoins = Math.max(15, Math.round(netCoinsNeeded / effectiveWeeks));
  const recCoinsPerSession = Math.max(5, Math.round(netCoinsNeeded / effectiveSessions));
  const estPacksPerStudent = Math.round((startCoins + recWeeklyCoins * effectiveWeeks) / packCost);
  const estPacksPerWeek = recWeeklyCoins / packCost;
  const estClassManualRedemptionsWeek = (estPacksPerWeek * 0.221 * 30 * 0.65).toFixed(1);

  return (
    <div className="lg:col-span-2 magrana-card rounded-2xl p-5 space-y-4 border border-amber-500/25">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Calculadora de Economía del Aula
            </h3>
            {isUsingAutoCalendar && (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                📅 Sincronizada con Magrana Control
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isUsingAutoCalendar
              ? 'Calcula automáticamente con tu horario real, trimestres y festivos configurados en Magrana Control.'
              : 'Vincula una clase de Magrana Control con horario para calcular automáticamente con tus días lectivos y festivos, o ajústalo manualmente.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {roomActiveCollections.length > 0 &&
            calcColsOverride &&
            calcCollections !== roomActiveCollections.length && (
              <button
                type="button"
                onClick={() => {
                  setCalcColsOverride(false);
                  setCalcCollections(roomActiveCollections.length);
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold cursor-pointer"
              >
                Usar colecciones activas ({roomActiveCollections.length})
              </button>
            )}
          {linkedControlClasses.length > 0 && (
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setCalcMode('auto')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  calcMode === 'auto'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                📅 Horario Control
              </button>
              <button
                type="button"
                onClick={() => setCalcMode('manual')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  calcMode === 'manual'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                ✏️ Manual
              </button>
            </div>
          )}
        </div>
      </div>

      {calcMode === 'auto' && activeCalcClass && autoEcon ? (
        autoEcon.hasSchedule ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="p-3 rounded-xl magrana-well space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>Clase vinculada (Magrana Control)</span>
                <select
                  value={activeCalcClass.id}
                  onChange={(e) => {
                    setCalcSelectedClassId(e.target.value);
                    setCalcScope('remaining');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-xs font-black text-slate-900 dark:text-white"
                >
                  {linkedControlClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                      {cls.subject ? ` (${cls.subject})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="p-3 rounded-xl magrana-well space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>Periodo a calcular</span>
                <select
                  value={calcScope}
                  onChange={(e) => setCalcScope(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="remaining">⏳ Lo que queda de curso (desde hoy)</option>
                  <option value="full_course">📅 Curso completo</option>
                  {(activeCalcCourse?.terms || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      🗓️ {t.name} ({formatShortEsDate(t.startDate)} → {formatShortEsDate(t.endDate)})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 dark:text-slate-200">
                <span>
                  <strong className="text-emerald-700 dark:text-emerald-300">Horario:</strong>{' '}
                  {autoEcon.scheduleSummary}
                </span>
                <span>
                  <strong className="text-emerald-700 dark:text-emerald-300">Fechas:</strong>{' '}
                  {formatShortEsDate(autoEcon.rangeStart)} → {formatShortEsDate(autoEcon.rangeEnd)}
                </span>
                <span>
                  <strong className="text-emerald-700 dark:text-emerald-300">Lectivos reales:</strong>{' '}
                  {autoEcon.rawClassDays} sesiones ({autoEcon.rawClassHours} h) en{' '}
                  {autoEcon.rawActiveWeeks} sem
                </span>
                <span>
                  <strong className="text-amber-700 dark:text-amber-300">Festivos descontados:</strong>{' '}
                  {autoEcon.holidayDaysSkipped}{' '}
                  {autoEcon.holidayDaysSkipped === 1 ? 'día de clase' : 'días de clase'}
                  {autoEcon.holidaysMatchedNames.length > 0
                    ? ` (${autoEcon.holidaysMatchedNames.slice(0, 3).join(', ')}${
                        autoEcon.holidaysMatchedNames.length > 3 ? '…' : ''
                      })`
                    : ''}
                </span>
              </div>
              {(autoEcon.usedDefaultTerms || fellBackToFullCourse) && (
                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  {fellBackToFullCourse
                    ? 'ℹ️ Curso fuera de fecha actual: mostrando curso completo'
                    : 'ℹ️ Usando trimestres estándar (configura trimestres en Magrana Control → Mis Cursos para mayor precisión)'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl magrana-well space-y-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <div className="flex items-center justify-between gap-1">
                  <span>Semanas fuera (FP Dual / FCT)</span>
                  <div className="flex items-center gap-1">
                    {[
                      { l: '0', v: 0 },
                      { l: '1.º FP', v: 7 },
                      { l: '2.º FP', v: 10 },
                    ].map((b) => (
                      <button
                        key={b.l}
                        type="button"
                        onClick={() => setCalcDualWeeks(b.v)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold cursor-pointer ${
                          calcDualWeeks === b.v
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {b.l}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={calcDualWeeks}
                  onChange={(e) =>
                    setCalcDualWeeks(Math.max(0, Math.min(25, Number(e.target.value) || 0)))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-sm font-black text-slate-900 dark:text-white"
                />
              </div>
              <label className="p-3 rounded-xl magrana-well space-y-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>Semanas recuperaciones / faltas</span>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={calcRecoveryWeeks}
                  onChange={(e) =>
                    setCalcRecoveryWeeks(Math.max(0, Math.min(12, Number(e.target.value) || 0)))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-sm font-black text-slate-900 dark:text-white"
                />
              </label>
              <label className="p-3 rounded-xl magrana-well space-y-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>{colsInputLabel}</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={calcCollections}
                  onChange={(e) => {
                    setCalcColsOverride(true);
                    setCalcCollections(Math.max(1, Math.min(12, Number(e.target.value) || 1)));
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-sm font-black text-slate-900 dark:text-white"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              ⚠️ La clase <strong>{activeCalcClass.name}</strong> aún no tiene horario semanal configurado en Magrana Control. Añade su horario en Control o usa el modo manual.
            </span>
            <button
              type="button"
              onClick={() => setCalcMode('manual')}
              className="px-3 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-extrabold cursor-pointer"
            >
              Pasar a modo manual
            </button>
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
              Calendarios tipo:
            </span>
            {[
              { label: 'Trimestre real (7 sem)', weeks: 7, cols: 1, sessions: 3 },
              { label: '2.º FP Dual · 300h fuera (16 sem)', weeks: 16, cols: 3, sessions: 3 },
              { label: '1.º FP Dual · 200h fuera (20 sem)', weeks: 20, cols: 3, sessions: 3 },
              { label: 'ESO / Bach curso real (25 sem)', weeks: 25, cols: 4, sessions: 3 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setCalcWeeks(preset.weeks);
                  setCalcColsOverride(true);
                  setCalcCollections(preset.cols);
                  setCalcSessionsPerWeek(preset.sessions);
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                  calcWeeks === preset.weeks && calcCollections === preset.cols
                    ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-300'
                    : 'magrana-well text-slate-600 dark:text-slate-300 hover:border-amber-400'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="p-3 rounded-xl magrana-well space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Semanas reales en el centro</span>
              <input
                type="number"
                min={1}
                max={40}
                value={calcWeeks}
                onChange={(e) => setCalcWeeks(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
                className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-sm font-black text-slate-900 dark:text-white"
              />
            </label>
            <label className="p-3 rounded-xl magrana-well space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Sesiones de clase / semana</span>
              <input
                type="number"
                min={1}
                max={10}
                value={calcSessionsPerWeek}
                onChange={(e) =>
                  setCalcSessionsPerWeek(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                }
                className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-sm font-black text-slate-900 dark:text-white"
              />
            </label>
            <label className="p-3 rounded-xl magrana-well space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>{colsInputLabel}</span>
              <input
                type="number"
                min={1}
                max={12}
                value={calcCollections}
                onChange={(e) => {
                  setCalcColsOverride(true);
                  setCalcCollections(Math.max(1, Math.min(12, Number(e.target.value) || 1)));
                }}
                className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-sm font-black text-slate-900 dark:text-white"
              />
            </label>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            Ritmo por sesión real
          </div>
          <div className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
            ~{recCoinsPerSession} 🪙
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-400">
            En {effectiveSessions} sesiones útiles
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            Monedas / semana
          </div>
          <div className="text-xl font-black text-amber-700 dark:text-amber-300 mt-0.5">
            {recWeeklyCoins} 🪙
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-400">
            ≈ {estPacksPerWeek.toFixed(1)} sobres/sem ({effectiveWeeks} sem)
          </div>
        </div>
        <div className="p-3.5 rounded-xl magrana-well">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Álbum estimado
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">90–95%</div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            ≈ {estPacksPerStudent} sobres / alumno
          </div>
        </div>
        <div className="p-3.5 rounded-xl magrana-well">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Carga docente (30 alum.)
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
            ~{estClassManualRedemptionsWeek} / sem
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Canjes manuales esperados
          </div>
        </div>
      </div>
    </div>
  );
}
