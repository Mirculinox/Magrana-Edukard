import React from 'react';
import { X } from 'lucide-react';
import { useMagranaI18n } from '@magrana/ui';
import CardVisual from './CardVisual';
import CardImageInput from './CardImageInput';
import { getRarityLabelKey } from '../i18n/messages';
import {
  PRIVILEGE_TEMPLATE_CATALOG,
  type DefaultPrivilegeCardTemplate,
} from '../utils/defaultPrivileges';
import {
  RARITY_META,
  type CardEffectType,
  type CardRarity,
  type EdukardCard,
  type EdukardCollection,
  type RequirementType,
} from '../types/edukard';

export interface EdukardPrivilegeCatalogAndCreateProps {
  showPrivilegeCatalog: boolean;
  setShowPrivilegeCatalog: (v: boolean) => void;
  showNewPrivilegeForm: boolean;
  setShowNewPrivilegeForm: (v: boolean) => void;
  roomPrivilegeCards: EdukardCard[];
  roomActiveCollections: EdukardCollection[];
  roomStudyCards: EdukardCard[];
  selectedRoomId: string;
  teacherId: string;
  handleAddPrivilegeFromTemplate: (tpl: DefaultPrivilegeCardTemplate) => void | Promise<void>;
  handleCreateCustomPrivilege: (e: React.FormEvent) => void | Promise<void>;
  formatPrivilegeRequirement: (card: EdukardCard) => string;
  newPrivTitle: string;
  setNewPrivTitle: (v: string) => void;
  newPrivSummary: string;
  setNewPrivSummary: (v: string) => void;
  newPrivIcon: string;
  setNewPrivIcon: (v: string) => void;
  newPrivImageUrl: string;
  setNewPrivImageUrl: (v: string) => void;
  newPrivRarity: CardRarity;
  setNewPrivRarity: (v: CardRarity) => void;
  newPrivReqType: RequirementType;
  setNewPrivReqType: (v: RequirementType) => void;
  newPrivReqCount: number;
  setNewPrivReqCount: (v: number) => void;
  newPrivReqRarity: CardRarity;
  setNewPrivReqRarity: (v: CardRarity) => void;
  newPrivReqCardId: string;
  setNewPrivReqCardId: (v: string) => void;
  newPrivCoinCost: number;
  setNewPrivCoinCost: (v: number) => void;
  newPrivReqMix: Record<CardRarity, number>;
  setNewPrivReqMix: React.Dispatch<React.SetStateAction<Record<CardRarity, number>>>;
  newPrivScopeColId: string;
  setNewPrivScopeColId: (v: string) => void;
  newPrivEffectType: CardEffectType;
  setNewPrivEffectType: (v: CardEffectType) => void;
  newPrivEffectCoins: number;
  setNewPrivEffectCoins: (v: number) => void;
}

export const EdukardPrivilegeCatalogAndCreate: React.FC<EdukardPrivilegeCatalogAndCreateProps> = ({
  showPrivilegeCatalog,
  setShowPrivilegeCatalog,
  showNewPrivilegeForm,
  setShowNewPrivilegeForm,
  roomPrivilegeCards,
  roomActiveCollections,
  roomStudyCards,
  selectedRoomId,
  teacherId,
  handleAddPrivilegeFromTemplate,
  handleCreateCustomPrivilege,
  formatPrivilegeRequirement,
  newPrivTitle,
  setNewPrivTitle,
  newPrivSummary,
  setNewPrivSummary,
  newPrivIcon,
  setNewPrivIcon,
  newPrivImageUrl,
  setNewPrivImageUrl,
  newPrivRarity,
  setNewPrivRarity,
  newPrivReqType,
  setNewPrivReqType,
  newPrivReqCount,
  setNewPrivReqCount,
  newPrivReqRarity,
  setNewPrivReqRarity,
  newPrivReqCardId,
  setNewPrivReqCardId,
  newPrivCoinCost,
  setNewPrivCoinCost,
  newPrivReqMix,
  setNewPrivReqMix,
  newPrivScopeColId,
  setNewPrivScopeColId,
  newPrivEffectType,
  setNewPrivEffectType,
  newPrivEffectCoins,
  setNewPrivEffectCoins,
}) => {
  const { t } = useMagranaI18n();

  return (
    <>
      {/* Galería rápida de efectos predeterminados */}
      {showPrivilegeCatalog && (
        <div className="p-4 rounded-xl magrana-well space-y-3 border-2 border-amber-500/40 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {t('priv.galleryTitle')}
            </span>
            <button
              type="button"
              onClick={() => setShowPrivilegeCatalog(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {PRIVILEGE_TEMPLATE_CATALOG.map((tpl, idx) => {
              const alreadyAdded = roomPrivilegeCards.some(
                (c) => c.title.toLowerCase() === tpl.title.toLowerCase()
              );
              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-white dark:bg-[#1F2D42] border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-xl shrink-0">{tpl.icon}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {tpl.title}
                        </span>
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${RARITY_META[tpl.rarity].badge}`}
                        >
                          {t(getRarityLabelKey(tpl.rarity))}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {tpl.summary}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => handleAddPrivilegeFromTemplate(tpl)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                  >
                    {alreadyAdded ? t('priv.addedBtn') : t('priv.addBtn')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Formulario para crear una carta de privilegio personalizada (con vista previa TCG en vivo) */}
      {showNewPrivilegeForm && (() => {
        const newScoped = newPrivScopeColId
          ? roomActiveCollections.find((c) => c.id === newPrivScopeColId)
          : null;
        const newPreviewDraft: EdukardCard = {
          id: 'preview-new',
          teacher_id: teacherId,
          collection_id: null,
          room_id: selectedRoomId,
          kind: 'privilege',
          title: newPrivTitle.trim() || t('priv.newDraftTitle'),
          summary:
            newPrivSummary.trim() ||
            (newPrivEffectType === 'coins'
              ? t('priv.newDraftCoinsSummary', { coins: newPrivEffectCoins })
              : t('teacher.defaultSummaryManual')),
          rarity: newPrivRarity,
          icon: newPrivIcon.trim() || '⭐',
          image_url: newPrivImageUrl.trim() || null,
          color: '#d97706',
          flash_question: null,
          flash_options: [],
          flash_correct_index: 0,
          requirement_type: newPrivReqType,
          requirement_card_id: newPrivReqType === 'specific_card_copies' ? newPrivReqCardId || null : null,
          requirement_rarity: newPrivReqType === 'rarity_count' ? newPrivReqRarity : null,
          requirement_count: newPrivReqCount,
          requirement_rarities: newPrivReqType === 'rarity_mix' ? newPrivReqMix : null,
          coin_cost: Math.max(0, Number(newPrivCoinCost) || 0),
          consume_requirements: true,
          requires_teacher_validation: newPrivEffectType !== 'coins',
          scope_label: newScoped ? (newScoped.subject || newScoped.title) : null,
          effect_type: newPrivEffectType,
          effect_coins: newPrivEffectType === 'coins' ? newPrivEffectCoins : 0,
          is_active: true,
        };
        return (
          <form
            onSubmit={handleCreateCustomPrivilege}
            className="p-4 rounded-xl magrana-well space-y-3 border-2 border-amber-500/40 animate-fade-in"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                {t('priv.createTitle')}
              </span>
              <button
                type="button"
                onClick={() => setShowNewPrivilegeForm(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    maxLength={4}
                    value={newPrivIcon}
                    onChange={(e) => setNewPrivIcon(e.target.value)}
                    placeholder="⭐"
                    className="sm:col-span-2 px-3 py-2 rounded-xl magrana-input text-center text-base"
                    title={t('priv.iconTitle')}
                  />
                  <input
                    type="text"
                    required
                    value={newPrivTitle}
                    onChange={(e) => setNewPrivTitle(e.target.value)}
                    placeholder={t('priv.titlePlaceholder')}
                    className="sm:col-span-6 px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
                  />
                  <select
                    value={newPrivRarity}
                    onChange={(e) => setNewPrivRarity(e.target.value as CardRarity)}
                    className="sm:col-span-4 px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
                  >
                    <option value="common">{t('rarity.common')}</option>
                    <option value="rare">{t('rarity.rare')}</option>
                    <option value="epic">{t('rarity.epic')}</option>
                    <option value="legendary">{t('rarity.legendary')}</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={newPrivSummary}
                  onChange={(e) => setNewPrivSummary(e.target.value)}
                  placeholder={t('priv.summaryPlaceholder')}
                  className="w-full px-3 py-2 rounded-xl magrana-input text-xs"
                />
                <CardImageInput
                  value={newPrivImageUrl}
                  onChange={setNewPrivImageUrl}
                  cardTitle={newPrivTitle}
                  cardSummary={newPrivSummary}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                    <span className="block">{t('priv.scopeLabel')}</span>
                    <select
                      value={newPrivScopeColId}
                      onChange={(e) => setNewPrivScopeColId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                    >
                      <option value="">{t('priv.scopeGlobalCreate')}</option>
                      {roomActiveCollections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {t('priv.scopeOnly', { subject: c.subject || c.title, title: c.title })}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                    <span className="block">{t('priv.effectTypeLabel')}</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={newPrivEffectType}
                        onChange={(e) => setNewPrivEffectType(e.target.value as CardEffectType)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                      >
                        <option value="manual">{t('priv.effectManualCreate')}</option>
                        <option value="coins">{t('priv.effectCoinsCreate')}</option>
                      </select>
                      {newPrivEffectType === 'coins' && (
                        <input
                          type="number"
                          min={5}
                          max={500}
                          value={newPrivEffectCoins}
                          onChange={(e) => setNewPrivEffectCoins(Math.max(5, Number(e.target.value) || 20))}
                          className="w-16 px-2 py-1.5 rounded-lg magrana-input text-center text-xs font-bold"
                          title={t('priv.effectCoinsTitle')}
                        />
                      )}
                    </div>
                  </label>
                </div>
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/70">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span className="font-bold">{t('priv.reqCreateLabel')}</span>
                    <select
                      value={newPrivReqType}
                      onChange={(e) => setNewPrivReqType(e.target.value as RequirementType)}
                      className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                    >
                      <option value="none">{t('priv.reqNone')}</option>
                      <option value="rarity_mix">{t('priv.reqRarityMix')}</option>
                      <option value="collection_count">{t('priv.reqCollectionCountCreate')}</option>
                      <option value="rarity_count">{t('priv.reqRarityCount')}</option>
                      <option value="specific_card_copies">{t('priv.reqSpecificCard')}</option>
                      <option value="same_card_copies">{t('priv.reqSameCard')}</option>
                    </select>
                    {newPrivReqType !== 'none' && newPrivReqType !== 'rarity_mix' && (
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={newPrivReqCount}
                        onChange={(e) => setNewPrivReqCount(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 px-2 py-1.5 rounded-lg magrana-input text-center font-bold"
                      />
                    )}
                    {newPrivReqType === 'rarity_count' && (
                      <select
                        value={newPrivReqRarity}
                        onChange={(e) => setNewPrivReqRarity(e.target.value as CardRarity)}
                        className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                      >
                        <option value="common">{t('rarity.common')}</option>
                        <option value="rare">{t('rarity.rare')}</option>
                        <option value="epic">{t('rarity.epic')}</option>
                        <option value="legendary">{t('rarity.legendary')}</option>
                      </select>
                    )}
                    {newPrivReqType === 'specific_card_copies' && (
                      <select
                        value={newPrivReqCardId}
                        onChange={(e) => setNewPrivReqCardId(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg magrana-input text-xs max-w-[260px]"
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
                  {newPrivReqType === 'rarity_mix' && (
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
                            value={newPrivReqMix[r] || 0}
                            onChange={(e) =>
                              setNewPrivReqMix((prev) => ({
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
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span className="font-bold">{t('priv.coinCostCreateLabel')}</span>
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step={5}
                        value={newPrivCoinCost}
                        onChange={(e) => setNewPrivCoinCost(Math.max(0, Number(e.target.value) || 0))}
                        className="w-20 px-2 py-1 rounded-lg magrana-input text-center font-black text-amber-700 dark:text-amber-300"
                      />
                      <span>🪙</span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t('priv.coinCostCreateHint')}
                    </span>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {t('priv.saveCardBtn')}
                  </button>
                </div>
              </div>
              <div className="lg:col-span-4 max-w-[210px] w-full mx-auto">
                <div className="text-[10px] font-black uppercase tracking-wider text-center text-slate-500 dark:text-slate-400 mb-1.5">
                  {t('teacher.previewTcgTitle')}
                </div>
                <CardVisual
                  card={newPreviewDraft}
                  requirementLabel={formatPrivilegeRequirement(newPreviewDraft)}
                  canPlay={true}
                  compact
                />
              </div>
            </div>
          </form>
        );
      })()}
    </>
  );
};
