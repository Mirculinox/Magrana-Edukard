import { Coins, Layers, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import {
  RARITY_META,
  type EdukardCard,
  type EdukardRedemption,
  type EdukardRoom,
  type EdukardWallet,
} from '../types/edukard';

interface EdukardRoomStudentsTabProps {
  selectedRoom: EdukardRoom;
  currentUserId?: string;
  redemptions: EdukardRedemption[];
  pendingValidationsCount: number;
  validationFilter: 'all' | 'mine';
  setValidationFilter: (v: 'all' | 'mine') => void;
  redemptionNotes: Record<string, string>;
  setRedemptionNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onResolveRedemption: (id: string, status: 'approved' | 'rejected', note: string) => void;
  roomPrivilegeCards: EdukardCard[];
  roomStudyCards: EdukardCard[];
  extraInventoryCards: EdukardCard[];
  wallets: EdukardWallet[];
  roomInventory: Array<{ student_key: string; card_id: string; quantity: number; ever_owned: boolean }>;
  selectedStudentKey: string | null;
  setSelectedStudentKey: (key: string | null) => void;
  giveCardId: string;
  setGiveCardId: (id: string) => void;
  customCoinDelta: number;
  setCustomCoinDelta: (v: number) => void;
  adjustingCard: string | null;
  onGoToSettings: () => void;
  onGiveBonusCoins: (wallet: EdukardWallet, delta: number) => Promise<void> | void;
  onAdjustStudentCard: (studentKey: string, cardId: string, delta: number) => void;
  onShowToast: (msg: string) => void;
}

export function EdukardRoomStudentsTab({
  selectedRoom,
  currentUserId,
  redemptions,
  pendingValidationsCount,
  validationFilter,
  setValidationFilter,
  redemptionNotes,
  setRedemptionNotes,
  onResolveRedemption,
  roomPrivilegeCards,
  roomStudyCards,
  extraInventoryCards,
  wallets,
  roomInventory,
  selectedStudentKey,
  setSelectedStudentKey,
  giveCardId,
  setGiveCardId,
  customCoinDelta,
  setCustomCoinDelta,
  adjustingCard,
  onGoToSettings,
  onGiveBonusCoins,
  onAdjustStudentCard,
  onShowToast,
}: EdukardRoomStudentsTabProps) {
  const visibleRedemptions =
    validationFilter === 'mine'
      ? redemptions.filter((r) => !r.target_teacher_id || r.target_teacher_id === currentUserId)
      : redemptions;

  const allRoomCards = [...roomPrivilegeCards, ...roomStudyCards];
  const cardsById = new Map<string, EdukardCard>();
  [...allRoomCards, ...extraInventoryCards].forEach((c) => cardsById.set(c.id, c));

  const invByStudent = new Map<
    string,
    Array<{ card_id: string; quantity: number; ever_owned: boolean }>
  >();
  let totalCopiesInRoom = 0;
  roomInventory.forEach((row) => {
    totalCopiesInRoom += Math.max(0, Number(row.quantity) || 0);
    const list = invByStudent.get(row.student_key) || [];
    list.push(row);
    invByStudent.set(row.student_key, list);
  });

  const totalCatalogCount = allRoomCards.length;
  const avgDistinct =
    wallets.length > 0
      ? Math.round(
          wallets.reduce((acc, w) => {
            const list = invByStudent.get(w.student_key) || [];
            return acc + list.filter((x) => x.ever_owned || x.quantity > 0).length;
          }, 0) / wallets.length
        )
      : 0;

  const selectedWallet = selectedStudentKey
    ? wallets.find((w) => w.student_key === selectedStudentKey) || null
    : null;
  const selectedInv = selectedWallet
    ? (invByStudent.get(selectedWallet.student_key) || []).filter((x) => x.quantity > 0)
    : [];

  return (
    <div className="space-y-4">
      {/* Bloque 1: Validaciones / Canjes */}
      <div className="magrana-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Canjes de Privilegios</span>
              {pendingValidationsCount > 0 && (
                <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-rose-500 text-white">
                  {pendingValidationsCount} pendientes
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Al rechazar un canje pendiente, las cartas destruidas se devuelven automáticamente al alumno.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setValidationFilter('all')}
              className={`px-3 py-1 rounded-lg cursor-pointer ${
                validationFilter === 'all'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Todas ({redemptions.length})
            </button>
            <button
              type="button"
              onClick={() => setValidationFilter('mine')}
              className={`px-3 py-1 rounded-lg cursor-pointer ${
                validationFilter === 'mine'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Mis privilegios
            </button>
          </div>
        </div>

        {visibleRedemptions.length === 0 ? (
          <p className="text-center py-4 text-xs text-slate-500 dark:text-slate-400">
            No hay canjes registrados en esta vista.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {visibleRedemptions.map((red) => {
              const draftNote = redemptionNotes[red.id] || '';
              return (
                <div key={red.id} className="p-3.5 rounded-xl magrana-well space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {red.student_name}
                        </span>
                        <span className="text-xs text-amber-700 dark:text-amber-300 font-bold">
                          usó «{red.card_title}»
                        </span>
                        {red.scope_label && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                            📚 {red.scope_label}
                          </span>
                        )}
                        {red.effect_type === 'coins' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                            🪙 Monedas auto
                          </span>
                        )}
                        {(red.coins_spent || 0) > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
                            −{red.coins_spent} 🪙
                          </span>
                        )}
                        {red.flash_passed ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            ✓ Flash superada
                          </span>
                        ) : red.teacher_note?.includes('Flash fallada') ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300">
                            💥 Flash fallada
                          </span>
                        ) : null}
                      </div>
                      {Array.isArray(red.consumed_summary) && red.consumed_summary.length > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          🔥 Sacrificadas:{' '}
                          {red.consumed_summary.map((c) => `${c.title} (x${c.count})`).join(', ')}
                          {red.refunded
                            ? (red.coins_spent || 0) > 0
                              ? ' · ↩️ Cartas y monedas reembolsadas'
                              : ' · ↩️ Reembolsadas'
                            : ''}
                        </p>
                      )}
                      {red.status !== 'pending' &&
                        red.teacher_note &&
                        !red.teacher_note.includes('Flash fallada') && (
                          <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 pt-0.5">
                            📋 Condición fijada: {red.teacher_note}
                          </p>
                        )}
                    </div>

                    {red.status !== 'pending' && (
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-lg shrink-0 ${
                          red.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {red.status === 'approved'
                          ? '✓ Aceptada'
                          : red.refunded
                          ? '↩️ Rechazada (devuelta)'
                          : '✕ Destruida (Flash)'}
                      </span>
                    )}
                  </div>

                  {red.status === 'pending' && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-0.5">
                          Regular efecto:
                        </span>
                        {[
                          { label: '⏱️ Solo 1 hora', text: 'Solo durante 1 hora' },
                          { label: '📅 Próxima clase', text: 'Se aplica en la próxima clase' },
                          { label: '📝 Próxima práctica', text: 'Válido en la próxima práctica' },
                          { label: '📄 Próximo examen', text: 'Válido en el próximo examen' },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() =>
                              setRedemptionNotes((prev) => ({
                                ...prev,
                                [red.id]: chip.text,
                              }))
                            }
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              draftNote === chip.text
                                ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-300'
                                : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) =>
                            setRedemptionNotes((prev) => ({
                              ...prev,
                              [red.id]: e.target.value,
                            }))
                          }
                          placeholder="Nota o condición para el alumno (opcional, ej. «Solo 1 hora en la próxima sesión»)..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl magrana-input text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => onResolveRedemption(red.id, 'approved', draftNote)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          ✓ Aceptar
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveRedemption(red.id, 'rejected', draftNote)}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-extrabold cursor-pointer shrink-0"
                          title="Rechaza y devuelve automáticamente las cartas y monedas al alumno"
                        >
                          ✕ Rechazar y devolver
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bloque 2: Alumnos, Monedas y Control de Cartas */}
      <div className="magrana-card rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Alumnos, Monedas y Control de Cartas</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pulsa «🃏 Cartas» en cualquier alumno para ver, regalar o quitar cartas de su inventario.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl magrana-well">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Alumnos activos
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {wallets.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl magrana-well">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Cartas en posesión (total)
            </div>
            <div className="text-xl font-black text-amber-700 dark:text-amber-400 mt-0.5">
              {totalCopiesInRoom} 🃏
            </div>
          </div>
          <div className="p-3.5 rounded-xl magrana-well">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Progreso medio del álbum
            </div>
            <div className="text-xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5">
              {avgDistinct} / {totalCatalogCount}
            </div>
          </div>
        </div>

        {wallets.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p>
              Vincula tus clases de Magrana Control en <strong>⚙️ Ajustes</strong> para que tus alumnos entren directamente desde su portal.
            </p>
            <button
              type="button"
              onClick={onGoToSettings}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Ir a Ajustes →
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {wallets.map((w) => {
              const stInv = invByStudent.get(w.student_key) || [];
              const totalCopies = stInv.reduce((acc, x) => acc + Math.max(0, x.quantity || 0), 0);
              const distinctOwned = stInv.filter((x) => x.ever_owned || x.quantity > 0).length;
              const privilegeCopies = stInv.reduce((acc, x) => {
                const card = cardsById.get(x.card_id);
                return acc + (card?.kind === 'privilege' ? Math.max(0, x.quantity || 0) : 0);
              }, 0);

              return (
                <div
                  key={w.id}
                  className="p-3.5 rounded-xl magrana-well flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {w.student_name}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>
                        Saldo:{' '}
                        <strong className="text-amber-700 dark:text-amber-300">{w.coins} 🪙</strong>
                      </span>
                      <span>Sobres: {w.packs_opened}</span>
                      <span>
                        Cartas:{' '}
                        <strong className="text-slate-900 dark:text-white">{totalCopies}</strong> (
                        {privilegeCopies} ⭐)
                      </span>
                      <span>
                        Álbum:{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {distinctOwned}/{totalCatalogCount}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentKey(w.student_key);
                        setGiveCardId(allRoomCards[0]?.id || '');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/35 text-fuchsia-700 dark:text-fuchsia-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>🃏 Cartas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onGiveBonusCoins(w, 15)}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>+15</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onGiveBonusCoins(w, selectedRoom.pack_cost || 30)}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      title={`Sumar ${selectedRoom.pack_cost || 30} monedas (coste de 1 sobre)`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>+1 Sobre ({selectedRoom.pack_cost || 30} 🪙)</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal individual: Ver, dar y quitar cartas a un alumno */}
        {selectedWallet && (
          <div
            onClick={() => setSelectedStudentKey(null)}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl magrana-modal p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Ficha Individual de Cartas
                  </span>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {selectedWallet.student_name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Saldo:{' '}
                    <strong className="text-amber-700 dark:text-amber-300">
                      {selectedWallet.coins} 🪙
                    </strong>{' '}
                    · Sobres abiertos: {selectedWallet.packs_opened}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentKey(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-xl magrana-well space-y-2.5">
                <label className="text-xs font-extrabold text-slate-900 dark:text-white block">
                  🪙 Ajustar monedas de este alumno (saldo actual: {selectedWallet.coins} 🪙)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {[-30, -10, 10, 30].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={async () => {
                        await onGiveBonusCoins(selectedWallet, amt);
                        onShowToast(amt > 0 ? `+${amt} monedas añadidas` : `${amt} monedas retiradas`);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer border ${
                        amt > 0
                          ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
                          : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/35 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {amt > 0 ? `+${amt}` : amt} 🪙
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <input
                      type="number"
                      value={customCoinDelta}
                      onChange={(e) => setCustomCoinDelta(Number(e.target.value) || 0)}
                      className="w-20 px-2.5 py-1.5 rounded-xl magrana-input text-xs font-bold text-center"
                      title="Cantidad personalizada (usa negativo para restar)"
                    />
                    <button
                      type="button"
                      disabled={!customCoinDelta}
                      onClick={async () => {
                        await onGiveBonusCoins(selectedWallet, customCoinDelta);
                        onShowToast(
                          customCoinDelta > 0
                            ? `+${customCoinDelta} monedas añadidas`
                            : `${customCoinDelta} monedas retiradas`
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Aplicar
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl magrana-well space-y-2.5">
                <label className="text-xs font-extrabold text-slate-900 dark:text-white block">
                  🎁 Dar una carta manualmente a este alumno
                </label>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={giveCardId}
                    onChange={(e) => setGiveCardId(e.target.value)}
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
                  >
                    <option value="">Selecciona una carta...</option>
                    {roomPrivilegeCards.length > 0 && (
                      <optgroup label="⭐ Cartas de Privilegio">
                        {roomPrivilegeCards.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icon} {c.title} ({RARITY_META[c.rarity].label})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {roomStudyCards.length > 0 && (
                      <optgroup label="📚 Cartas de Temario">
                        {roomStudyCards.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icon} {c.title} ({RARITY_META[c.rarity].label})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <button
                    type="button"
                    disabled={!giveCardId || adjustingCard !== null}
                    onClick={() => onAdjustStudentCard(selectedWallet.student_key, giveCardId, 1)}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
                  >
                    + Dar 1 copia
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Cartas que tiene actualmente ({selectedInv.reduce((a, b) => a + b.quantity, 0)}{' '}
                  copias)
                </h4>

                {selectedInv.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6 magrana-well rounded-xl">
                    Este alumno todavía no tiene ninguna carta en su inventario.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedInv.map((item) => {
                      const card = cardsById.get(item.card_id);
                      if (!card) return null;
                      const isBusy =
                        adjustingCard === `${selectedWallet.student_key}_${item.card_id}`;
                      return (
                        <div
                          key={item.card_id}
                          className="p-3 rounded-xl magrana-well flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xl shrink-0">{card.icon}</span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                  {card.title}
                                </span>
                                <span
                                  className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${RARITY_META[card.rarity].badge}`}
                                >
                                  {RARITY_META[card.rarity].label}
                                </span>
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                  {card.kind === 'privilege' ? '⭐ Privilegio' : '📚 Temario'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {card.summary}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                onAdjustStudentCard(selectedWallet.student_key, item.card_id, -1)
                              }
                              title="Quitar 1 copia"
                              className="w-7 h-7 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-black text-sm flex items-center justify-center cursor-pointer disabled:opacity-40"
                            >
                              −
                            </button>
                            <span className="w-8 text-center font-mono text-xs font-black text-slate-900 dark:text-white">
                              x{item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                onAdjustStudentCard(selectedWallet.student_key, item.card_id, 1)
                              }
                              title="Dar 1 copia más"
                              className="w-7 h-7 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-black text-sm flex items-center justify-center cursor-pointer disabled:opacity-40"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                onAdjustStudentCard(
                                  selectedWallet.student_key,
                                  item.card_id,
                                  -item.quantity
                                )
                              }
                              title="Quitar todas las copias de esta carta"
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-40 ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
