import React from 'react';
import { ArrowRight, Plus, Search, X } from 'lucide-react';
import { HelpGuideButton } from './HelpGuideButton';
import type { EdukardRoom } from '../types/edukard';

export interface RoomSummaryInfo {
  collections: number;
  classes: number;
  classNames: string[];
  students: number;
  pendingRedemptions: number;
  latestPending?: { studentName: string; cardTitle: string } | null;
  privileges: number;
}

export interface EdukardRoomsListViewProps {
  rooms: EdukardRoom[];
  roomSummaries: Record<string, RoomSummaryInfo>;
  sharedRoomIds: Set<string>;
  totalPendingRedemptions: number;
  roomSearch: string;
  setRoomSearch: (v: string) => void;
  showNewRoomForm: boolean;
  setShowNewRoomForm: React.Dispatch<React.SetStateAction<boolean>>;
  newRoomTitle: string;
  setNewRoomTitle: (v: string) => void;
  newRoomSubject: string;
  setNewRoomSubject: (v: string) => void;
  newRoomPackCost: number;
  setNewRoomPackCost: (v: number) => void;
  newRoomStartCoins: number;
  setNewRoomStartCoins: (v: number) => void;
  handleCreateRoom: (e: React.FormEvent) => void | Promise<void>;
  onOpenRoom: (roomId: string, subTab: 'students' | 'content') => void;
}

export const EdukardRoomsListView: React.FC<EdukardRoomsListViewProps> = ({
  rooms,
  roomSummaries,
  sharedRoomIds,
  totalPendingRedemptions,
  roomSearch,
  setRoomSearch,
  showNewRoomForm,
  setShowNewRoomForm,
  newRoomTitle,
  setNewRoomTitle,
  newRoomSubject,
  setNewRoomSubject,
  newRoomPackCost,
  setNewRoomPackCost,
  newRoomStartCoins,
  setNewRoomStartCoins,
  handleCreateRoom,
  onOpenRoom,
}) => {
  return (
    <>
      {/* Cabecera de la lista de gamificaciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Mis Gamificaciones
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Elige una gamificación para configurar su temario, privilegios, canjes y clases vinculadas.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <HelpGuideButton
            title="Guía rápida · Magrana Edukard"
            subtitle="Cómo poner en marcha tu gamificación en 3 pasos."
            items={[
              {
                label: '1. Crea o entra en una gamificación',
                description: 'Cada tarjeta es una gamificación independiente. Pulsa en cualquiera para entrar y gestionarla.',
              },
              {
                label: '2. Activa temario y vincula clases',
                description: 'Dentro de la gamificación, activa tus colecciones en «📚 Temario» y vincula tus clases de Magrana Control en «⚙️ Ajustes».',
              },
              {
                label: '3. Personaliza privilegios y valida canjes',
                description: 'Edita cualquier privilegio para cambiar su efecto, asignatura o requisito. Los canjes y alumnos viven juntos en «👥 Alumnos y Canjes».',
              },
              {
                label: '4. Co-edita con compañeros',
                description: 'En «⚙️ Ajustes → Co-editores» invita a otro docente con su código MGR-XXXXXX; le llegará a su Bandeja Central.',
              },
            ]}
          />
          <button
            type="button"
            onClick={() => setShowNewRoomForm((p) => !p)}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Gamificación</span>
          </button>
        </div>
      </div>

      {/* Formulario compacto para crear nueva gamificación */}
      {showNewRoomForm && (
        <form
          onSubmit={handleCreateRoom}
          className="magrana-card rounded-2xl p-5 space-y-4 border-2 border-amber-500/40 animate-fade-in"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Crear nueva gamificación
            </span>
            <button
              type="button"
              onClick={() => setShowNewRoomForm(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                Nombre
              </label>
              <input
                type="text"
                required
                value={newRoomTitle}
                onChange={(e) => setNewRoomTitle(e.target.value)}
                placeholder="Ej. 1º Laboratorio · Curso 26-27"
                className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                Curso / Etiqueta (opcional)
              </label>
              <input
                type="text"
                value={newRoomSubject}
                onChange={(e) => setNewRoomSubject(e.target.value)}
                placeholder="Ej. 4º ESO / Biología"
                className="w-full px-3 py-2 rounded-xl magrana-input text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                Coste sobre (🪙)
              </label>
              <input
                type="number"
                min={5}
                value={newRoomPackCost}
                onChange={(e) => setNewRoomPackCost(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-bold text-center"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                Inicial
              </label>
              <input
                type="number"
                min={0}
                value={newRoomStartCoins}
                onChange={(e) => setNewRoomStartCoins(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-xl magrana-input text-xs font-bold text-center"
                title="Monedas de bienvenida"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
              >
                Crear
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Banner global de canjes pendientes (1 clic directo a validar) */}
      {totalPendingRedemptions > 0 && (
        <div className="rounded-2xl p-4 bg-gradient-to-r from-rose-950 via-amber-950 to-amber-900 text-white border border-amber-500/30 shadow-md space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-pulse" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                {totalPendingRedemptions === 1
                  ? 'Tienes 1 canje pendiente de validar'
                  : `Tienes ${totalPendingRedemptions} canjes pendientes de validar`}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {rooms
              .filter((r) => (roomSummaries[r.id]?.pendingRedemptions || 0) > 0)
              .map((r) => {
                const s = roomSummaries[r.id];
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onOpenRoom(r.id, 'students')}
                    className="px-3.5 py-2 rounded-xl bg-black/25 hover:bg-black/40 border border-white/15 text-xs flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <span className="font-extrabold text-white">{r.title}</span>
                    {s?.latestPending && (
                      <span className="text-[11px] text-amber-200/90 hidden sm:inline">
                        ({s.latestPending.studentName} · {s.latestPending.cardTitle})
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                      Validar ({s?.pendingRedemptions}) →
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Buscador rápido de gamificaciones */}
      {rooms.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={roomSearch}
            onChange={(e) => setRoomSearch(e.target.value)}
            placeholder="Buscar gamificación o clase vinculada..."
            className="magrana-input w-full pl-10 pr-8 py-2.5 rounded-xl text-xs font-medium"
          />
          {roomSearch && (
            <button
              type="button"
              onClick={() => setRoomSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Grid de tarjetas de gamificaciones */}
      {rooms.length === 0 ? (
        <div className="magrana-card rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Aún no tienes ninguna gamificación creada.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Crea tu primera gamificación para activar colecciones de estudio, privilegios y conectarla con tus clases de Magrana Control.
          </p>
          <button
            type="button"
            onClick={() => setShowNewRoomForm(true)}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear mi primera gamificación</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms
            .filter((r) => {
              const q = roomSearch.trim().toLowerCase();
              if (!q) return true;
              const s = roomSummaries[r.id];
              const clsText = (s?.classNames || []).join(' ').toLowerCase();
              return (
                r.title.toLowerCase().includes(q) ||
                (r.subject || '').toLowerCase().includes(q) ||
                clsText.includes(q)
              );
            })
            .map((r) => {
              const isShared = sharedRoomIds.has(r.id);
              const summary = roomSummaries[r.id] || {
                collections: 0,
                classes: r.magrana_class_id ? 1 : 0,
                classNames: [],
                students: 0,
                pendingRedemptions: 0,
                privileges: 0,
              };
              const isReady = summary.collections > 0 && summary.classes > 0;
              const openRoom = () => onOpenRoom(r.id, isReady ? 'students' : 'content');
              return (
                <div
                  key={r.id}
                  role="button"
                  tabIndex={0}
                  onClick={openRoom}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openRoom();
                    }
                  }}
                  className="magrana-card rounded-2xl overflow-hidden text-left hover:border-amber-500/60 hover:-translate-y-0.5 hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between group"
                >
                  {/* Franja visual superior */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600" />
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      {/* Título + Badges */}
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-base font-black text-slate-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors line-clamp-2">
                            {r.title}
                          </span>
                          {isShared && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
                              Co-editada
                            </span>
                          )}
                        </div>
                        {r.subject && (
                          <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {r.subject}
                          </span>
                        )}
                      </div>

                      {/* Mini KPIs 2x2 */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="px-2.5 py-2 rounded-xl magrana-well">
                          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            Alumnos
                          </div>
                          <div className="text-sm font-black text-slate-900 dark:text-white">
                            👥 {summary.students}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 rounded-xl magrana-well">
                          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            Temario activo
                          </div>
                          <div
                            className={`text-sm font-black ${
                              summary.collections === 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            📚 {summary.collections}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 rounded-xl magrana-well">
                          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            Privilegios
                          </div>
                          <div className="text-sm font-black text-slate-900 dark:text-white">
                            ⭐ {summary.privileges}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 rounded-xl magrana-well">
                          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            Coste sobre
                          </div>
                          <div className="text-sm font-black text-amber-700 dark:text-amber-300">
                            🪙 {r.pack_cost}
                          </div>
                        </div>
                      </div>

                      {/* Estado de canjes de privilegios */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRoom(r.id, 'students');
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                          summary.pendingRedemptions > 0
                            ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700/60 hover:bg-amber-100/80 dark:hover:bg-amber-950/50'
                            : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-extrabold ${
                              summary.pendingRedemptions > 0
                                ? 'text-amber-900 dark:text-amber-300'
                                : 'text-emerald-800 dark:text-emerald-400'
                            }`}
                          >
                            {summary.pendingRedemptions > 0
                              ? `🔔 ${summary.pendingRedemptions} ${
                                  summary.pendingRedemptions === 1
                                    ? 'canje por validar'
                                    : 'canjes por validar'
                                }`
                              : '✓ Sin canjes pendientes'}
                          </span>
                          {summary.pendingRedemptions > 0 && (
                            <span className="text-[10px] font-black text-amber-700 dark:text-amber-300">
                              Revisar →
                            </span>
                          )}
                        </div>
                        {summary.pendingRedemptions > 0 && summary.latestPending && (
                          <p className="text-[11px] text-amber-800/90 dark:text-amber-200/80 truncate mt-0.5">
                            {summary.latestPending.studentName} · «{summary.latestPending.cardTitle}»
                          </p>
                        )}
                      </button>

                      {/* Clases vinculadas */}
                      <div className="text-[11px] font-semibold truncate">
                        {summary.classes > 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            🔗{' '}
                            {summary.classNames.length > 0
                              ? summary.classNames.join(', ')
                              : `${summary.classes} ${summary.classes === 1 ? 'clase vinculada' : 'clases vinculadas'}`}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400">
                            ○ Sin clases de Control vinculadas
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Pie de tarjeta */}
                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-xs">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {r.require_flash_on_play ? '⚡ Flash activa' : 'Sin Flash'}
                      </span>
                      <span className="font-extrabold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                        <span>{isReady ? 'Abrir clase' : 'Configurar'}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </>
  );
};
