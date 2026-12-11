import React from 'react';
import { Check, Coins, Copy, Link2, Settings, Trash2, UserPlus } from 'lucide-react';
import { EdukardEconomyCalculatorCard } from './EdukardEconomyCalculatorCard';
import type { ControlClassInfo, ControlCourse } from '../utils/calendarEconomy';
import type { EdukardCard, EdukardCollection, EdukardRoom } from '../types/edukard';

export interface EdukardRoomSettingsTabProps {
  selectedRoom: EdukardRoom;
  currentUserId: string | undefined;
  roomActiveCollections: EdukardCollection[];
  roomStudyCards: EdukardCard[];
  controlClasses: ControlClassInfo[];
  controlCourses: ControlCourse[];
  roomLinkedClassIds: Set<string>;
  // Economy calculator state
  calcMode: 'auto' | 'manual';
  setCalcMode: (v: 'auto' | 'manual') => void;
  calcSelectedClassId: string;
  setCalcSelectedClassId: (v: string) => void;
  calcScope: string;
  setCalcScope: (v: string) => void;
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
  // Rewards & general room settings state
  draftRewards: {
    actimagen: number;
    examenes: number;
    colab: number;
    control_positive: number;
  };
  setDraftRewards: React.Dispatch<
    React.SetStateAction<{
      actimagen: number;
      examenes: number;
      colab: number;
      control_positive: number;
    }>
  >;
  editRoomTitle: string;
  setEditRoomTitle: (v: string) => void;
  editRoomSubject: string;
  setEditRoomSubject: (v: string) => void;
  editRoomPackCost: number;
  setEditRoomPackCost: (v: number) => void;
  editRoomStartCoins: number;
  setEditRoomStartCoins: (v: number) => void;
  editRoomRequireFlash: boolean;
  setEditRoomRequireFlash: (v: boolean) => void;
  // Collaborators
  collaborators: any[];
  myUserCode: string;
  copiedUserCode: boolean;
  copyMyUserCode: () => void;
  inviteCodeInput: string;
  setInviteCodeInput: (v: string) => void;
  inviting: boolean;
  inviteStatusMsg: string | null;
  handleInviteCollaborator: (e: React.FormEvent) => void | Promise<void>;
  handleRemoveCollaborator: (collabId: string) => void | Promise<void>;
  // Room actions
  handleToggleClassLink: (classId: string) => void | Promise<void>;
  handleUpdateRoom: (roomId: string, patch: Partial<EdukardRoom>) => Promise<void>;
  handleDeleteRoom: (room: EdukardRoom) => void | Promise<void>;
  showToast: (msg: string) => void;
}

export const EdukardRoomSettingsTab: React.FC<EdukardRoomSettingsTabProps> = ({
  selectedRoom,
  currentUserId,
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
  draftRewards,
  setDraftRewards,
  editRoomTitle,
  setEditRoomTitle,
  editRoomSubject,
  setEditRoomSubject,
  editRoomPackCost,
  setEditRoomPackCost,
  editRoomStartCoins,
  setEditRoomStartCoins,
  editRoomRequireFlash,
  setEditRoomRequireFlash,
  collaborators,
  myUserCode,
  copiedUserCode,
  copyMyUserCode,
  inviteCodeInput,
  setInviteCodeInput,
  inviting,
  inviteStatusMsg,
  handleInviteCollaborator,
  handleRemoveCollaborator,
  handleToggleClassLink,
  handleUpdateRoom,
  handleDeleteRoom,
  showToast,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Tarjeta 0: Calculadora de Economía del Aula (sincronizada con horario y festivos de Magrana Control) */}
      <EdukardEconomyCalculatorCard
        selectedRoom={selectedRoom}
        editRoomPackCost={editRoomPackCost}
        editRoomStartCoins={editRoomStartCoins}
        roomActiveCollections={roomActiveCollections}
        roomStudyCards={roomStudyCards}
        controlClasses={controlClasses}
        controlCourses={controlCourses}
        roomLinkedClassIds={roomLinkedClassIds}
        calcMode={calcMode}
        setCalcMode={setCalcMode}
        calcSelectedClassId={calcSelectedClassId}
        setCalcSelectedClassId={setCalcSelectedClassId}
        calcScope={calcScope}
        setCalcScope={setCalcScope}
        calcDualWeeks={calcDualWeeks}
        setCalcDualWeeks={setCalcDualWeeks}
        calcRecoveryWeeks={calcRecoveryWeeks}
        setCalcRecoveryWeeks={setCalcRecoveryWeeks}
        calcWeeks={calcWeeks}
        setCalcWeeks={setCalcWeeks}
        calcSessionsPerWeek={calcSessionsPerWeek}
        setCalcSessionsPerWeek={setCalcSessionsPerWeek}
        calcCollections={calcCollections}
        setCalcCollections={setCalcCollections}
        calcColsOverride={calcColsOverride}
        setCalcColsOverride={setCalcColsOverride}
      />

      {/* Tarjeta 1: Clases de Magrana Control vinculadas */}
      <div className="magrana-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Clases de Magrana Control vinculadas
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Activa qué clases participan en esta gamificación. Los alumnos de esas clases entrarán directamente desde su portal.
        </p>
        {controlClasses.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 p-3 rounded-xl magrana-well">
            No se han encontrado clases en Magrana Control todavía. Crea una clase en Magrana Control y aparecerá aquí.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {controlClasses.map((cls) => {
              const linked = roomLinkedClassIds.has(cls.id) || selectedRoom.magrana_class_id === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => handleToggleClassLink(cls.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                    linked
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                      : 'magrana-well text-slate-600 dark:text-slate-300 hover:border-amber-500/50'
                  }`}
                >
                  <span>{linked ? '✓' : '+'}</span>
                  <span>
                    {cls.name}
                    {cls.subject ? ` (${cls.subject})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tarjeta 2: Monedas automáticas (con botón Guardar explícito) */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await handleUpdateRoom(selectedRoom.id, {
            reward_rules: draftRewards,
          });
          showToast('Recompensas automáticas guardadas');
        }}
        className="magrana-card rounded-2xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Coins className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Monedas automáticas por apps de Magrana
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          En Actimagen y Exámenes se entrega en proporción a la nota (ej. con 20 🪙 máx. y un 5/10, recibe 10 🪙).
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              ['actimagen', 'Actimagen (máx. con 10)'],
              ['examenes', 'Exámenes (máx. con 10)'],
              ['colab', 'Magrana Colab'],
              ['control_positive', 'Positivo en Control'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="p-2.5 rounded-xl magrana-well flex flex-col gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300"
            >
              <span>{label}</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={draftRewards[key]}
                  onChange={(e) =>
                    setDraftRewards((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-2 py-1 rounded-lg magrana-input text-xs font-extrabold text-amber-700 dark:text-amber-300"
                />
                <span>🪙</span>
              </div>
            </label>
          ))}
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
          >
            Guardar recompensas
          </button>
        </div>
      </form>

      {/* Tarjeta 3: Configuración general del sobre y Pregunta Flash */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await handleUpdateRoom(selectedRoom.id, {
            title: editRoomTitle.trim() || selectedRoom.title,
            subject: editRoomSubject.trim(),
            pack_cost: Math.max(5, editRoomPackCost),
            starting_coins: Math.max(0, editRoomStartCoins),
            require_flash_on_play: editRoomRequireFlash,
          });
          showToast('Ajustes generales guardados');
        }}
        className="magrana-card rounded-2xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Ajustes del sobre y Pregunta Flash
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Nombre
            </label>
            <input
              type="text"
              required
              value={editRoomTitle}
              onChange={(e) => setEditRoomTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-bold"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Etiqueta / curso
            </label>
            <input
              type="text"
              value={editRoomSubject}
              onChange={(e) => setEditRoomSubject(e.target.value)}
              placeholder="Ej. 4º ESO"
              className="w-full px-3 py-2 rounded-xl magrana-input text-xs"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Coste del sobre (🪙)
            </label>
            <input
              type="number"
              min={5}
              value={editRoomPackCost}
              onChange={(e) => setEditRoomPackCost(Number(e.target.value) || 30)}
              className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-bold text-center"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Monedas iniciales (🪙)
            </label>
            <input
              type="number"
              min={0}
              value={editRoomStartCoins}
              onChange={(e) => setEditRoomStartCoins(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-bold text-center"
            />
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={editRoomRequireFlash}
            onChange={(e) => setEditRoomRequireFlash(e.target.checked)}
            className="w-4 h-4 accent-amber-600"
          />
          <span>Exigir Pregunta Flash al jugar privilegios</span>
        </label>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
          >
            Guardar ajustes
          </button>
        </div>
      </form>

      {/* Tarjeta 4: Co-editores */}
      <div className="magrana-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-fuchsia-600 dark:text-fuchsia-400" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Co-editores ({collaborators.filter((c) => c.status === 'accepted').length})
            </h3>
          </div>
          {myUserCode && (
            <button
              type="button"
              onClick={copyMyUserCode}
              title="Comparte este código para que otro docente te invite"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/15 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition"
            >
              <span className="text-slate-500 dark:text-slate-400">Tu código:</span>
              <span className="font-mono font-black text-amber-700 dark:text-amber-300">
                {myUserCode}
              </span>
              {copiedUserCode ? (
                <Check className="w-3 h-3 text-emerald-500" />
              ) : (
                <Copy className="w-3 h-3 text-slate-400" />
              )}
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Invita a otro docente con su código{' '}
          <span className="font-mono font-bold text-amber-700 dark:text-amber-300">MGR-XXXXXX</span>. Le llegará a su Bandeja Central de Magrana.
        </p>
        <form onSubmit={handleInviteCollaborator} className="flex gap-2">
          <input
            type="text"
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
            placeholder="MGR-XXXXXX"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl magrana-input font-mono text-xs font-bold uppercase focus:outline-none focus:border-fuchsia-500"
          />
          <button
            type="submit"
            disabled={inviting || !inviteCodeInput.trim()}
            className="px-3.5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer shrink-0"
          >
            {inviting ? 'Enviando...' : 'Invitar'}
          </button>
        </form>
        {inviteStatusMsg && (
          <div className="p-2.5 rounded-xl magrana-well text-xs font-semibold text-slate-800 dark:text-slate-200">
            {inviteStatusMsg}
          </div>
        )}
        {collaborators.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-700/80">
            {collaborators.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-xl magrana-well flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-black text-slate-900 dark:text-white">
                    {c.collaborator_name}
                  </span>
                  <span className="ml-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {c.collaborator_code}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                      c.status === 'accepted'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : c.status === 'rejected'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {c.status === 'accepted'
                      ? '✓ Activo'
                      : c.status === 'rejected'
                      ? '✕ Rechazada'
                      : '⏳ Pendiente'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCollaborator(c.id)}
                    className="text-rose-600 dark:text-rose-400 hover:underline font-bold cursor-pointer"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Acceso libre opcional (solo si no se vincula a Magrana Control) */}
      <details className="lg:col-span-2 magrana-card rounded-2xl p-4 text-xs">
        <summary className="font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none flex items-center justify-between gap-2">
          <span>🔗 Acceso libre sin clase de Magrana Control (opcional)</span>
          <span className="text-[11px] font-mono text-slate-400">{selectedRoom.code}</span>
        </summary>
        <div className="pt-3 mt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
          <p className="text-slate-500 dark:text-slate-400 max-w-xl">
            Si ya vinculaste tu clase de Magrana Control arriba, tus alumnos entran automáticamente desde su portal. Usa este enlace solo si quieres dar acceso directo sin clase.
          </p>
          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}/play/${selectedRoom.code}`;
              navigator.clipboard.writeText(url);
              showToast(`Enlace directo copiado (${selectedRoom.code})`);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/15 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar enlace ({selectedRoom.code})</span>
          </button>
        </div>
      </details>

      {/* Tarjeta 5: Zona de peligro (solo creador) */}
      {selectedRoom.teacher_id === currentUserId && (
        <div className="lg:col-span-2 rounded-2xl p-4 bg-rose-500/5 border border-rose-500/25 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-black text-rose-700 dark:text-rose-400">
              Eliminar gamificación
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Se eliminará esta gamificación y los inventarios asociados (tus colecciones de temario se conservan).
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleDeleteRoom(selectedRoom)}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Eliminar gamificación</span>
          </button>
        </div>
      )}
    </div>
  );
};
