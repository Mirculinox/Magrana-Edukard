import React, { useState } from 'react';
import { Edit3, Eye, Trash2, X } from 'lucide-react';
import { useMagranaI18n } from '@magrana/ui';
import CardVisual from './CardVisual';
import CardImageInput from './CardImageInput';
import { getRarityLabelKey } from '../i18n/messages';
import {
  RARITY_META,
  type CardEffectType,
  type CardRarity,
  type EdukardCard,
  type EdukardCollection,
  type RequirementType,
} from '../types/edukard';

export interface EdukardPrivilegeCardsListProps {
  roomPrivilegeCards: EdukardCard[];
  roomActiveCollections: EdukardCollection[];
  roomStudyCards: EdukardCard[];
  selectedRoomTeacherId: string;
  currentUserId: string | undefined;
  formatPrivilegeRequirement: (card: EdukardCard) => string;
  handleUpdatePrivilegeCard: (cardId: string, patch: Partial<EdukardCard>) => Promise<void>;
  handleDeletePrivilegeCard: (cardId: string) => void | Promise<void>;
  setPreviewPrivCard: (card: EdukardCard) => void;
  showToast: (msg: string) => void;
}

export const EdukardPrivilegeCardsList: React.FC<EdukardPrivilegeCardsListProps> = ({
  roomPrivilegeCards,
  roomActiveCollections,
  roomStudyCards,
  selectedRoomTeacherId,
  currentUserId,
  formatPrivilegeRequirement,
  handleUpdatePrivilegeCard,
  handleDeletePrivilegeCard,
  setPreviewPrivCard,
  showToast,
}) => {
  const { t } = useMagranaI18n();
  const [editingPrivId, setEditingPrivId] = useState<string | null>(null);
  const [editPrivTitle, setEditPrivTitle] = useState('');
  const [editPrivSummary, setEditPrivSummary] = useState('');
  const [editPrivIcon, setEditPrivIcon] = useState('⭐');
  const [editPrivImageUrl, setEditPrivImageUrl] = useState('');
  const [editPrivRarity, setEditPrivRarity] = useState<CardRarity>('rare');
  const [editPrivScopeColId, setEditPrivScopeColId] = useState<string>('');
  const [editPrivEffectType, setEditPrivEffectType] = useState<CardEffectType>('manual');
  const [editPrivEffectCoins, setEditPrivEffectCoins] = useState<number>(0);
  const [editPrivReqType, setEditPrivReqType] = useState<RequirementType>('none');
  const [editPrivReqCount, setEditPrivReqCount] = useState<number>(1);
  const [editPrivReqRarity, setEditPrivReqRarity] = useState<CardRarity>('rare');
  const [editPrivReqCardId, setEditPrivReqCardId] = useState<string>('');
  const [editPrivCoinCost, setEditPrivCoinCost] = useState<number>(0);
  const [editPrivReqMix, setEditPrivReqMix] = useState<Record<CardRarity, number>>({
    common: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      {roomPrivilegeCards.map((card) => {
        const isEditing = editingPrivId === card.id;
        const canEditCard =
          card.teacher_id === currentUserId || selectedRoomTeacherId === currentUserId;
        const isCoinsCard = card.effect_type === 'coins' && (card.effect_coins || 0) > 0;
        return (
          <div
            key={card.id}
            className={`p-4 rounded-xl border transition ${
              isEditing
                ? 'lg:col-span-2 bg-amber-50/60 dark:bg-slate-800/80 border-amber-500/50 space-y-3'
                : card.is_active
                ? 'magrana-well space-y-2.5'
                : 'magrana-well opacity-60 space-y-2.5'
            }`}
          >
            {isEditing ? (() => {
              const editScoped = editPrivScopeColId
                ? roomActiveCollections.find((c) => c.id === editPrivScopeColId)
                : null;
              const editPreviewDraft: EdukardCard = {
                ...card,
                title: editPrivTitle.trim() || card.title,
                summary: editPrivSummary.trim() || card.summary,
                icon: editPrivIcon.trim() || card.icon,
                image_url: editPrivImageUrl.trim() || null,
                rarity: editPrivRarity,
                scope_label: editScoped ? (editScoped.subject || editScoped.title) : null,
                effect_type: editPrivEffectType,
                effect_coins: editPrivEffectType === 'coins' ? editPrivEffectCoins : 0,
                requirement_type: editPrivReqType,
                requirement_count: editPrivReqCount,
                requirement_rarity: editPrivReqRarity,
                requirement_card_id: editPrivReqCardId || null,
                requirement_rarities: editPrivReqType === 'rarity_mix' ? editPrivReqMix : null,
                coin_cost: Math.max(0, Number(editPrivCoinCost) || 0),
              };
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      {t('priv.editTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingPrivId(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-8 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          maxLength={4}
                          value={editPrivIcon}
                          onChange={(e) => setEditPrivIcon(e.target.value)}
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg magrana-input text-center text-base"
                        />
                        <input
                          type="text"
                          value={editPrivTitle}
                          onChange={(e) => setEditPrivTitle(e.target.value)}
                          className="sm:col-span-6 px-3 py-1.5 rounded-lg magrana-input text-xs font-bold"
                        />
                        <select
                          value={editPrivRarity}
                          onChange={(e) => setEditPrivRarity(e.target.value as CardRarity)}
                          className="sm:col-span-4 px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                        >
                          <option value="common">{t('rarity.common')}</option>
                          <option value="rare">{t('rarity.rare')}</option>
                          <option value="epic">{t('rarity.epic')}</option>
                          <option value="legendary">{t('rarity.legendary')}</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={editPrivSummary}
                        onChange={(e) => setEditPrivSummary(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg magrana-input text-xs"
                      />
                      <CardImageInput
                        value={editPrivImageUrl}
                        onChange={setEditPrivImageUrl}
                        cardTitle={editPrivTitle}
                        cardSummary={editPrivSummary}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={editPrivScopeColId}
                          onChange={(e) => setEditPrivScopeColId(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                        >
                          <option value="">{t('priv.scopeGlobalEdit')}</option>
                          {roomActiveCollections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {t('priv.scopeOnly', { subject: c.subject || c.title, title: c.title })}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-2">
                          <select
                            value={editPrivEffectType}
                            onChange={(e) => setEditPrivEffectType(e.target.value as CardEffectType)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                          >
                            <option value="manual">{t('priv.effectManualEdit')}</option>
                            <option value="coins">{t('priv.effectCoinsEdit')}</option>
                          </select>
                          {editPrivEffectType === 'coins' && (
                            <input
                              type="number"
                              min={5}
                              max={500}
                              value={editPrivEffectCoins}
                              onChange={(e) => setEditPrivEffectCoins(Math.max(5, Number(e.target.value) || 20))}
                              className="w-16 px-2 py-1.5 rounded-lg magrana-input text-center text-xs font-bold"
                            />
                          )}
                        </div>
                      </div>

                      {/* Requisito al jugar */}
                      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700/70 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-slate-600 dark:text-slate-300 font-bold">
                            {t('priv.reqEditLabel')}
                          </span>
                          <select
                            value={editPrivReqType}
                            onChange={(e) => setEditPrivReqType(e.target.value as RequirementType)}
                            className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-medium"
                          >
                            <option value="none">{t('priv.reqNone')}</option>
                            <option value="collection_count">{t('priv.reqCollectionCountEdit')}</option>
                            <option value="rarity_mix">{t('priv.reqRarityMix')}</option>
                            <option value="rarity_count">{t('priv.reqRarityCount')}</option>
                            <option value="specific_card_copies">{t('priv.reqSpecificCard')}</option>
                            <option value="same_card_copies">{t('priv.reqSameCard')}</option>
                          </select>
                          {editPrivReqType !== 'none' && editPrivReqType !== 'rarity_mix' && (
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={editPrivReqCount}
                              onChange={(e) => setEditPrivReqCount(Math.max(1, Number(e.target.value) || 1))}
                              className="w-16 px-2 py-1.5 rounded-lg magrana-input text-center font-bold"
                            />
                          )}
                          {editPrivReqType === 'rarity_count' && (
                            <select
                              value={editPrivReqRarity}
                              onChange={(e) => setEditPrivReqRarity(e.target.value as CardRarity)}
                              className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                            >
                              <option value="common">{t('rarity.common')}</option>
                              <option value="rare">{t('rarity.rare')}</option>
                              <option value="epic">{t('rarity.epic')}</option>
                              <option value="legendary">{t('rarity.legendary')}</option>
                            </select>
                          )}
                          {editPrivReqType === 'specific_card_copies' && (
                            <select
                              value={editPrivReqCardId}
                              onChange={(e) => setEditPrivReqCardId(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg magrana-input text-xs max-w-[240px]"
                            >
                              <option value="">{t('priv.selectStudyCard')}</option>
                              {roomStudyCards.map((sc) => (
                                <option key={sc.id} value={sc.id}>
                                  {sc.icon} {sc.title} ({t(getRarityLabelKey(sc.rarity))})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        {editPrivReqType === 'rarity_mix' && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {(['common', 'rare', 'epic', 'legendary'] as CardRarity[]).map((r) => (
                              <label
                                key={r}
                                className="p-2 rounded-lg bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-[11px] font-bold flex items-center justify-between gap-1"
                              >
                                <span>{t(getRarityLabelKey(r))}</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={15}
                                  value={editPrivReqMix[r] || 0}
                                  onChange={(e) =>
                                    setEditPrivReqMix((prev) => ({
                                      ...prev,
                                      [r]: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-12 px-1.5 py-0.5 rounded magrana-input text-center font-black"
                                />
                              </label>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-slate-600 dark:text-slate-300 font-bold">
                            {t('priv.coinCostEditLabel')}
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={500}
                              step={5}
                              value={editPrivCoinCost}
                              onChange={(e) => setEditPrivCoinCost(Math.max(0, Number(e.target.value) || 0))}
                              className="w-20 px-2 py-1 rounded-lg magrana-input text-center font-black text-amber-700 dark:text-amber-300"
                            />
                            <span>🪙</span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('priv.coinCostEditHint')}
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPrivId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
                        >
                          {t('priv.cancelBtn')}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const scoped = editPrivScopeColId
                              ? roomActiveCollections.find((c) => c.id === editPrivScopeColId)
                              : null;
                            const isCoins = editPrivEffectType === 'coins' && editPrivEffectCoins > 0;
                            const mixTotal =
                              editPrivReqType === 'rarity_mix'
                                ? (['common', 'rare', 'epic', 'legendary'] as CardRarity[]).reduce(
                                    (s, r) => s + Math.max(0, Number(editPrivReqMix[r]) || 0),
                                    0
                                  )
                                : 0;
                            const finalReqType: RequirementType =
                              editPrivReqType === 'rarity_mix' && mixTotal <= 0 ? 'none' : editPrivReqType;
                            await handleUpdatePrivilegeCard(card.id, {
                              title: editPrivTitle.trim() || card.title,
                              summary: editPrivSummary.trim() || card.summary,
                              icon: editPrivIcon.trim() || card.icon,
                              image_url: editPrivImageUrl.trim() || null,
                              rarity: editPrivRarity,
                              scope_collection_id: scoped ? scoped.id : null,
                              scope_label: scoped ? (scoped.subject || scoped.title) : null,
                              effect_type: isCoins ? 'coins' : 'manual',
                              effect_coins: isCoins ? editPrivEffectCoins : 0,
                              requires_teacher_validation: !isCoins,
                              requirement_type: finalReqType,
                              requirement_count:
                                finalReqType === 'none'
                                  ? 0
                                  : finalReqType === 'rarity_mix'
                                  ? mixTotal
                                  : Math.max(1, editPrivReqCount),
                              requirement_rarity: finalReqType === 'rarity_count' ? editPrivReqRarity : null,
                              requirement_card_id:
                                finalReqType === 'specific_card_copies'
                                  ? editPrivReqCardId || null
                                  : null,
                              requirement_rarities: finalReqType === 'rarity_mix' ? editPrivReqMix : null,
                              coin_cost: Math.max(0, Number(editPrivCoinCost) || 0),
                            });
                            setEditingPrivId(null);
                            showToast(t('priv.updatedToast'));
                          }}
                          className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {t('priv.saveChangesBtn')}
                        </button>
                      </div>
                    </div>
                    <div className="lg:col-span-4 max-w-[210px] w-full mx-auto">
                      <div className="text-[10px] font-black uppercase tracking-wider text-center text-slate-500 dark:text-slate-400 mb-1.5">
                        {t('teacher.previewTcgTitle')}
                      </div>
                      <CardVisual
                        card={editPreviewDraft}
                        requirementLabel={formatPrivilegeRequirement(editPreviewDraft)}
                        canPlay={true}
                        compact
                      />
                    </div>
                  </div>
                </div>
              );
            })() : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="text-2xl shrink-0 leading-none mt-0.5">{card.icon}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {card.title}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${RARITY_META[card.rarity].badge}`}
                        >
                          {t(getRarityLabelKey(card.rarity))}
                        </span>
                        {isCoinsCard && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                            ⚡ +{card.effect_coins} 🪙
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {card.summary}
                      </p>
                    </div>
                  </div>

                  {canEditCard ? (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={card.is_active}
                        onChange={(e) =>
                          handleUpdatePrivilegeCard(card.id, { is_active: e.target.checked })
                        }
                        className="w-4 h-4 accent-amber-600"
                      />
                      <span>{t('priv.activeLabel')}</span>
                    </label>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                      {t('priv.otherTeacherBadge')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      🔥 {formatPrivilegeRequirement(card)}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                      {card.scope_label ? `📚 ${card.scope_label}` : t('priv.scopeGlobalBadge')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewPrivCard(card)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-indigo-500/20 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      title={t('priv.previewTitle')}
                    >
                      <Eye className="w-3 h-3" />
                      <span>{t('priv.previewBtn')}</span>
                    </button>
                    {canEditCard && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPrivId(card.id);
                            setEditPrivTitle(card.title);
                            setEditPrivSummary(card.summary);
                            setEditPrivIcon(card.icon);
                            setEditPrivImageUrl(card.image_url || '');
                            setEditPrivRarity(card.rarity);
                            setEditPrivScopeColId(card.scope_collection_id || '');
                            setEditPrivEffectType(card.effect_type || 'manual');
                            setEditPrivEffectCoins(card.effect_coins || 20);
                            setEditPrivReqType(card.requirement_type || 'none');
                            setEditPrivReqCount(card.requirement_count || 1);
                            setEditPrivReqRarity(card.requirement_rarity || 'rare');
                            setEditPrivReqCardId(card.requirement_card_id || '');
                            setEditPrivCoinCost(Math.max(0, Number(card.coin_cost) || 0));
                            setEditPrivReqMix({
                              common: Number(card.requirement_rarities?.common) || 0,
                              rare: Number(card.requirement_rarities?.rare) || 0,
                              epic: Number(card.requirement_rarities?.epic) || 0,
                              legendary: Number(card.requirement_rarities?.legendary) || 0,
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{t('priv.editBtn')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePrivilegeCard(card.id)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                          title={t('priv.deleteTitle')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
