import React from 'react';
import { AlertTriangle, CheckCircle2, Flame, X } from 'lucide-react';
import { useMagranaI18n } from '@magrana/ui';
import {
  RARITY_META,
  type CardRarity,
  type EdukardCard,
  type EdukardQuestion,
} from '../types/edukard';
import { getRarityLabelKey } from '../i18n/messages';

export interface StudentRoomModalsProps {
  // Study flashcard modal
  studyCard: EdukardCard | null;
  setStudyCard: (card: EdukardCard | null) => void;
  studyPickedOpt: number | null;
  setStudyPickedOpt: (opt: number | null) => void;
  // Play privilege card modal
  playingCard: EdukardCard | null;
  setPlayingCard: (card: EdukardCard | null) => void;
  isPlaying: boolean;
  playStep: 'sacrifice' | 'flash' | 'confirm';
  setPlayStep: (step: 'sacrifice' | 'flash' | 'confirm') => void;
  totalSacrificeNeeded: number;
  isRarityMixPlay: boolean;
  requiredMixMap: Record<CardRarity, number>;
  selectedByRarity: Record<CardRarity, number>;
  isSacrificeComplete: boolean;
  selectedSacrificeTotal: number;
  eligibleForCurrentPlay: Array<{ card: EdukardCard; qty: number }>;
  sacrificeSelection: Record<string, number>;
  setSacrificeSelection: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  playFlashBankQuestion: EdukardQuestion | null;
  playFlashCard: EdukardCard | null;
  executePlayCardRpc: (selectedOptionIndex: number | null) => void | Promise<void>;
}

export const StudentRoomModals: React.FC<StudentRoomModalsProps> = ({
  studyCard,
  setStudyCard,
  studyPickedOpt,
  setStudyPickedOpt,
  playingCard,
  setPlayingCard,
  isPlaying,
  playStep,
  setPlayStep,
  totalSacrificeNeeded,
  isRarityMixPlay,
  requiredMixMap,
  selectedByRarity,
  isSacrificeComplete,
  selectedSacrificeTotal,
  eligibleForCurrentPlay,
  sacrificeSelection,
  setSacrificeSelection,
  playFlashBankQuestion,
  playFlashCard,
  executePlayCardRpc,
}) => {
  const { t } = useMagranaI18n();
  return (
    <>
      {/* MODAL REPASO FLASHCARD */}
      {studyCard && (
        <div
          onClick={() => setStudyCard(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-3xl bg-slate-900 border border-indigo-400/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{studyCard.icon}</span>
                <h3 className="text-base font-black text-white">{studyCard.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setStudyCard(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 bg-slate-950 p-3.5 rounded-2xl border border-white/10 leading-relaxed">
              {studyCard.summary}
            </p>
            {studyCard.flash_question && (
              <div className="space-y-2.5">
                <p className="text-sm font-extrabold text-indigo-300">
                  {t('modal.flashQuestionLabel', { question: studyCard.flash_question })}
                </p>
                <div className="space-y-2">
                  {(studyCard.flash_options || []).map((opt, idx) => {
                    const isPicked = studyPickedOpt === idx;
                    const isCorrect = idx === studyCard.flash_correct_index;
                    let cls = 'bg-slate-950 border-white/15 text-slate-200 hover:border-indigo-400';
                    if (studyPickedOpt !== null) {
                      if (isCorrect) cls = 'bg-emerald-600/25 border-emerald-400 text-emerald-200 font-bold';
                      else if (isPicked) cls = 'bg-red-600/25 border-red-400 text-red-200';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setStudyPickedOpt(idx)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL JUGAR CARTA: PASO 1 (VALIDAR/CAMBIAR SACRIFICIO) -> PASO 2 (PREGUNTA FLASH DE ALTO RIESGO) */}
      {playingCard && (
        <div
          onClick={() => !isPlaying && setPlayingCard(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-900 border border-amber-400/50 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-amber-300">
                {t('modal.playCardTitle', { title: playingCard.title })}
              </h3>
              <button
                type="button"
                disabled={isPlaying}
                onClick={() => setPlayingCard(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(playingCard.coin_cost || 0) > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 font-bold flex items-center justify-between gap-2">
                <span>{t('modal.extraCoinCost')}</span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/25 text-amber-300 font-black">
                  {playingCard.coin_cost} 🪙
                </span>
              </div>
            )}

            {playStep === 'sacrifice' && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 space-y-1">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {t('modal.step1Title', {
                        count: totalSacrificeNeeded,
                        scope: playingCard.scope_label ? ` (${playingCard.scope_label})` : '',
                      })}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-100/80">
                    {t('modal.step1Desc')}
                  </p>
                </div>

                {isRarityMixPlay ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                    {(['common', 'rare', 'epic', 'legendary'] as CardRarity[])
                      .filter((r) => requiredMixMap[r] > 0)
                      .map((r) => {
                        const done = selectedByRarity[r] === requiredMixMap[r];
                        return (
                          <span
                            key={r}
                            className={`px-2.5 py-1 rounded-lg border ${
                              done
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                            }`}
                          >
                            {t(getRarityLabelKey(r), undefined, RARITY_META[r].label)}: {selectedByRarity[r]}/{requiredMixMap[r]}
                          </span>
                        );
                      })}
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-slate-300">{t('modal.selectedCardsLabel')}</span>
                    <span className={isSacrificeComplete ? 'text-emerald-400' : 'text-amber-400'}>
                      {selectedSacrificeTotal} / {totalSacrificeNeeded}
                    </span>
                  </div>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {eligibleForCurrentPlay.map(({ card: sc, qty }) => {
                    const picked = sacrificeSelection[sc.id] || 0;
                    const canAddMore = isRarityMixPlay
                      ? picked < qty && selectedByRarity[sc.rarity] < requiredMixMap[sc.rarity]
                      : picked < qty && selectedSacrificeTotal < totalSacrificeNeeded;
                    return (
                      <div
                        key={sc.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          picked > 0
                            ? 'bg-amber-500/15 border-amber-400/50'
                            : 'bg-slate-950/70 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg shrink-0">{sc.icon}</span>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{sc.title}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${RARITY_META[sc.rarity].badge}`}>
                                {t(getRarityLabelKey(sc.rarity), undefined, RARITY_META[sc.rarity].label)}
                              </span>
                              <span className="text-[10px] text-slate-400">{t('modal.youHaveQty', { qty })}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={picked <= 0}
                            onClick={() =>
                              setSacrificeSelection((prev) => ({
                                ...prev,
                                [sc.id]: Math.max(0, (prev[sc.id] || 0) - 1),
                              }))
                            }
                            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-white font-black cursor-pointer"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-mono font-black text-amber-300">{picked}</span>
                          <button
                            type="button"
                            disabled={!canAddMore}
                            onClick={() =>
                              setSacrificeSelection((prev) => ({
                                ...prev,
                                [sc.id]: Math.min(qty, (prev[sc.id] || 0) + 1),
                              }))
                            }
                            className="w-7 h-7 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-30 text-slate-950 font-black cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!isSacrificeComplete}
                  onClick={() => setPlayStep(playFlashBankQuestion || playFlashCard ? 'flash' : 'confirm')}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-40 text-slate-950 font-black text-sm cursor-pointer"
                >
                  {playFlashBankQuestion || playFlashCard
                    ? t('modal.validateAndFlashBtn')
                    : t('modal.validateAndContinueBtn')}
                </button>
              </div>
            )}

            {playStep === 'flash' && (playFlashBankQuestion || playFlashCard) && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>{t('modal.flashWarningBold1')}</strong>{' '}
                    {t('modal.flashWarningMid', { title: playingCard.title })}{' '}
                    <strong>{t('modal.flashWarningBold2')}</strong>{' '}
                    {t('modal.flashWarningEnd')}
                  </div>
                </div>

                <p className="text-xs font-bold text-slate-400">
                  {playFlashBankQuestion
                    ? t('modal.flashBankLabel')
                    : t('modal.flashAlbumLabel', { title: playFlashCard?.title || '' })}
                </p>
                <p className="text-sm font-extrabold text-white">
                  {playFlashBankQuestion ? playFlashBankQuestion.question : playFlashCard?.flash_question}
                </p>
                <div className="space-y-2">
                  {(playFlashBankQuestion
                    ? playFlashBankQuestion.options
                    : playFlashCard?.flash_options || []
                  ).map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={isPlaying}
                      onClick={() => executePlayCardRpc(idx)}
                      className="w-full text-left px-3.5 py-3 rounded-xl border bg-slate-950 border-white/15 text-slate-100 hover:border-amber-400 hover:bg-amber-500/10 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {playStep === 'confirm' && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
                  {t('modal.confirmPrefix')} <strong>«{playingCard.title}»</strong>{' '}
                  {totalSacrificeNeeded > 0 ? t('modal.confirmWithSacrifice') : t('modal.confirmSingleCard')}
                  {(playingCard.coin_cost || 0) > 0
                    ? t('modal.confirmCoinsSuffix', { cost: playingCard.coin_cost || 0 })
                    : ''}
                  .
                </div>
                <button
                  type="button"
                  disabled={isPlaying}
                  onClick={() => executePlayCardRpc(null)}
                  className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isPlaying ? t('modal.confirmActivatingBtn') : t('modal.confirmPlayBtn')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
