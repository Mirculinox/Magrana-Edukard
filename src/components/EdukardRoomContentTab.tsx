import { Eye } from 'lucide-react';
import { useMagranaI18n } from '@magrana/ui';
import type { EdukardCollection, EdukardQuestionBank, EdukardRoom } from '../types/edukard';

interface EdukardRoomContentTabProps {
  selectedRoom: EdukardRoom;
  currentUserId?: string;
  collections: EdukardCollection[];
  collectionCardCounts: Record<string, number>;
  linkedCollectionIds: Set<string>;
  roomActiveCollections: EdukardCollection[];
  questionBanks: EdukardQuestionBank[];
  questionBankCounts: Record<string, number>;
  linkedQuestionBankIds: Set<string>;
  roomActiveQuestionBanks: EdukardQuestionBank[];
  onOpenAiModal: () => void;
  onGoToQuestionsTab: () => void;
  onInspectCollection: (col: EdukardCollection, readOnly: boolean) => void;
  onToggleCollectionInRoom: (collectionId: string) => void;
  onToggleQuestionBankInRoom: (bankId: string) => void;
}

export function EdukardRoomContentTab({
  selectedRoom,
  currentUserId,
  collections,
  collectionCardCounts,
  linkedCollectionIds,
  roomActiveCollections,
  questionBanks,
  questionBankCounts,
  linkedQuestionBankIds,
  roomActiveQuestionBanks,
  onOpenAiModal,
  onGoToQuestionsTab,
  onInspectCollection,
  onToggleCollectionInRoom,
  onToggleQuestionBankInRoom,
}: EdukardRoomContentTabProps) {
  const { t } = useMagranaI18n();
  const coEditorCollections = roomActiveCollections.filter((c) => c.teacher_id !== currentUserId);
  const coEditorBanks = roomActiveQuestionBanks.filter((b) => b.teacher_id !== currentUserId);

  return (
    <div className="space-y-5">
      <div className="magrana-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {t('content.colsTitle', { count: linkedCollectionIds.size })}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {t('content.colsDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAiModal}
            className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer shrink-0"
          >
            {t('content.createColAiBtn')}
          </button>
        </div>

        {coEditorCollections.length > 0 && (
          <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">
              {t('content.coeditorColsTitle')}
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {coEditorCollections.map((col) => (
                <div
                  key={col.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/30"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {col.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {col.subject || t('cols.subjectFallback')} · {col.author_name || t('content.coeditorFallback')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectCollection(col, true)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('content.viewBtn')}</span>
                    </button>
                    {selectedRoom.teacher_id === currentUserId && (
                      <button
                        type="button"
                        onClick={() => onToggleCollectionInRoom(col.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                      >
                        {t('content.removeBtn')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {collections.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('content.emptyColsDesc')}
            </p>
            <button
              type="button"
              onClick={onOpenAiModal}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
            >
              {t('content.emptyColsBtn')}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('content.yourColsTitle')}
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {collections.map((col) => {
                const active = linkedCollectionIds.has(col.id);
                return (
                  <div
                    key={col.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'magrana-well hover:border-amber-500/40'
                    }`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => onToggleCollectionInRoom(col.id)}
                        className="w-4 h-4 accent-emerald-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {col.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {col.subject || t('content.generalFallback')} ·{' '}
                          {t('cols.cardsCount', { count: collectionCardCounts[col.id] || 0 })}
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onInspectCollection(col, false)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('content.cardsBtn')}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Bancos de Preguntas Flash activos en esta gamificación */}
      <div className="magrana-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {t('content.banksTitle', { count: linkedQuestionBankIds.size })}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {t('content.banksDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToQuestionsTab}
            className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer shrink-0"
          >
            {t('content.manageBanksBtn')}
          </button>
        </div>

        {coEditorBanks.length > 0 && (
          <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">
              {t('content.coeditorBanksTitle')}
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {coEditorBanks.map((bank) => (
                <div
                  key={bank.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/30"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {bank.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {bank.subject || t('content.sharedBankFallback')}
                    </div>
                  </div>
                  {selectedRoom.teacher_id === currentUserId && (
                    <button
                      type="button"
                      onClick={() => onToggleQuestionBankInRoom(bank.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer shrink-0"
                    >
                      {t('content.removeBtn')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {questionBanks.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('content.emptyBanksPrefix')}{' '}
              <strong>{t('teacher.tabQuestionsShort')}</strong> {t('content.emptyBanksSuffix')}
            </p>
            <button
              type="button"
              onClick={onGoToQuestionsTab}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
            >
              {t('content.goToBanksBtn')}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('content.yourBanksTitle')}
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {questionBanks.map((bank) => {
                const active = linkedQuestionBankIds.has(bank.id);
                const qCount = questionBankCounts[bank.id] || 0;
                return (
                  <label
                    key={bank.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'magrana-well hover:border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => onToggleQuestionBankInRoom(bank.id)}
                        className="w-4 h-4 accent-emerald-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {bank.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {bank.subject || t('content.generalFallback')} ·{' '}
                          {qCount === 1
                            ? t('content.questionOne')
                            : t('content.questionMany', { count: qCount })}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                        active
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {active ? t('content.statusActive') : t('content.statusInactive')}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
