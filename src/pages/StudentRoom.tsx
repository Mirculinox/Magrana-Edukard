import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { Coins, Layers, BookOpen, PackageOpen, X } from 'lucide-react';
import { LanguageSelector, useMagranaI18n } from '@magrana/ui';
import { supabase } from '../utils/supabase';
import { computeSmartSacrifice } from '../utils/smartSacrifice';
import CardVisual from '../components/CardVisual';
import { StudentRoomModals } from '../components/StudentRoomModals';
import { getRarityLabelKey } from '../i18n/messages';
import {
  RARITY_META,
  type CardRarity,
  type EdukardRoom,
  type EdukardCollection,
  type EdukardCard,
  type EdukardQuestion,
  type EdukardWallet,
  type EdukardInventoryItem,
  type EdukardRedemption,
} from '../types/edukard';

interface DrawnCard {
  card_id: string;
  title: string;
  summary: string;
  rarity: EdukardCard['rarity'];
  kind: EdukardCard['kind'];
  icon: string;
  color: string;
  image_url?: string | null;
  new_quantity: number;
  is_new: boolean;
}

export default function StudentRoom() {
  const { t } = useMagranaI18n();
  const { code } = useParams<{ code: string }>();
  const [searchParams] = useSearchParams();
  const cleanCode = (code || '').trim().toUpperCase();

  const urlName = searchParams.get('guest_name') || '';
  const urlMagranaStudentId = searchParams.get('magrana_student_id') || null;
  const urlMagranaUid = searchParams.get('magrana_uid') || null;

  const [studentName, setStudentName] = useState(() => {
    if (urlName.trim()) return urlName.trim();
    return localStorage.getItem('edukard_student_name') || '';
  });
  const [nameInput, setNameInput] = useState(studentName);

  // Identidad canónica: prioriza uid:<magrana_uid> para que un mismo alumno en Biología y Matemáticas
  // comparta SIEMPRE una única cartera y álbum dentro de la misma gamificación.
  const studentKey = useMemo(() => {
    if (urlMagranaUid) return `uid:${urlMagranaUid}`;
    if (urlMagranaStudentId) return `mag:${urlMagranaStudentId}`;
    const norm = studentName.trim().toLowerCase().replace(/\s+/g, '_');
    return norm ? `guest:${norm}` : '';
  }, [urlMagranaUid, urlMagranaStudentId, studentName]);

  const [room, setRoom] = useState<EdukardRoom | null>(null);
  const [activeCollections, setActiveCollections] = useState<EdukardCollection[]>([]);
  const [selectedPackCollectionId, setSelectedPackCollectionId] = useState<string>('mixed');
  const [albumCollectionFilter, setAlbumCollectionFilter] = useState<string>('all');
  const [allCards, setAllCards] = useState<EdukardCard[]>([]);
  const [roomQuestions, setRoomQuestions] = useState<EdukardQuestion[]>([]);
  const [wallet, setWallet] = useState<EdukardWallet | null>(null);
  const [inventory, setInventory] = useState<EdukardInventoryItem[]>([]);
  const [redemptions, setRedemptions] = useState<EdukardRedemption[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tab, setTab] = useState<'packs' | 'hand' | 'album'>('packs');
  const [isOpeningPack, setIsOpeningPack] = useState(false);
  const [drawnCards, setDrawnCards] = useState<DrawnCard[] | null>(null);

  // Study Flashcard Modal
  const [studyCard, setStudyCard] = useState<EdukardCard | null>(null);
  const [studyPickedOpt, setStudyPickedOpt] = useState<number | null>(null);

  // Play Card Flow (Paso 1: Validar/ajustar sacrificio -> Paso 2: Pregunta Flash con riesgo real)
  const [playingCard, setPlayingCard] = useState<EdukardCard | null>(null);
  const [playStep, setPlayStep] = useState<'sacrifice' | 'flash' | 'confirm'>('sacrifice');
  const [sacrificeSelection, setSacrificeSelection] = useState<Record<string, number>>({});
  const [playFlashCard, setPlayFlashCard] = useState<EdukardCard | null>(null);
  const [playFlashBankQuestion, setPlayFlashBankQuestion] = useState<EdukardQuestion | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playResultBanner, setPlayResultBanner] = useState<{ kind: 'success' | 'danger'; text: string } | null>(null);

  const loadRoomData = useCallback(async () => {
    if (!cleanCode) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data: roomRow, error: rErr } = await supabase
        .from('edukard_rooms')
        .select('*')
        .eq('code', cleanCode)
        .maybeSingle();

      if (rErr || !roomRow) {
        setErrorMsg(t('student.roomNotFoundDesc', { code: cleanCode }));
        setLoading(false);
        return;
      }
      setRoom(roomRow as EdukardRoom);

      const { data: rcRows } = await supabase
        .from('edukard_room_collections')
        .select('collection_id')
        .eq('room_id', roomRow.id);
      const colIds = (rcRows || []).map((x: any) => x.collection_id);

      const [privRes, studyRes, colsRes] = await Promise.all([
        supabase.from('edukard_cards').select('*').eq('room_id', roomRow.id).eq('is_active', true),
        colIds.length > 0
          ? supabase.from('edukard_cards').select('*').in('collection_id', colIds).eq('is_active', true)
          : Promise.resolve({ data: [] }),
        colIds.length > 0
          ? supabase.from('edukard_collections').select('*').in('id', colIds).order('title', { ascending: true })
          : Promise.resolve({ data: [] }),
      ]);

      const loadedCols = (colsRes.data || []) as EdukardCollection[];
      setActiveCollections(loadedCols);
      if (loadedCols.length === 1) {
        setSelectedPackCollectionId(loadedCols[0].id);
      } else {
        setSelectedPackCollectionId((prev) =>
          prev !== 'mixed' && loadedCols.some((c) => c.id === prev) ? prev : 'mixed'
        );
      }

      const merged = [...((studyRes.data || []) as EdukardCard[]), ...((privRes.data || []) as EdukardCard[])];
      setAllCards(merged);

      // Cargar Preguntas Flash desde los Bancos de Preguntas activos en esta gamificación (SQL v5)
      try {
        const { data: rqbRows } = await supabase
          .from('edukard_room_question_banks')
          .select('bank_id')
          .eq('room_id', roomRow.id);
        const bankIds = (rqbRows || []).map((x: any) => x.bank_id).filter(Boolean);
        if (bankIds.length > 0) {
          const { data: qRows } = await supabase
            .from('edukard_questions')
            .select('*')
            .in('bank_id', bankIds);
          setRoomQuestions((qRows || []) as EdukardQuestion[]);
        } else {
          setRoomQuestions([]);
        }
      } catch {
        setRoomQuestions([]);
      }

      if (studentKey && studentName.trim()) {
        const { data: wData } = await supabase.rpc('edukard_ensure_wallet', {
          p_room_id: roomRow.id,
          p_student_key: studentKey,
          p_student_name: studentName.trim(),
          p_magrana_student_id: urlMagranaStudentId,
        });
        if (wData) setWallet(wData as EdukardWallet);

        const [invRes, redRes] = await Promise.all([
          supabase.from('edukard_inventory').select('*').eq('room_id', roomRow.id).eq('student_key', studentKey),
          supabase
            .from('edukard_redemptions')
            .select('*')
            .eq('room_id', roomRow.id)
            .eq('student_key', studentKey)
            .order('created_at', { ascending: false })
            .limit(20),
        ]);
        setInventory((invRes.data || []) as EdukardInventoryItem[]);
        setRedemptions((redRes.data || []) as EdukardRedemption[]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t('student.loadError'));
    } finally {
      setLoading(false);
    }
  }, [cleanCode, studentKey, studentName, urlMagranaStudentId, t]);

  useEffect(() => {
    loadRoomData();
  }, [loadRoomData]);

  const invByCardId = useMemo(() => {
    const map: Record<string, EdukardInventoryItem> = {};
    inventory.forEach((it) => {
      map[it.card_id] = it;
    });
    return map;
  }, [inventory]);

  const cardsById = useMemo(() => {
    const map: Record<string, EdukardCard> = {};
    allCards.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [allCards]);

  const studyCards = useMemo(() => allCards.filter((c) => c.kind === 'study'), [allCards]);
  const privilegeCards = useMemo(() => allCards.filter((c) => c.kind !== 'study'), [allCards]);

  const totalOwnedStudyCopies = useMemo(() => {
    return studyCards.reduce((sum, c) => sum + (invByCardId[c.id]?.quantity || 0), 0);
  }, [studyCards, invByCardId]);

  const discoveredStudyCount = useMemo(() => {
    return studyCards.filter((c) => Boolean(invByCardId[c.id]?.ever_owned)).length;
  }, [studyCards, invByCardId]);

  const getEligibleStudyCardsForPrivilege = useCallback(
    (card: EdukardCard): Array<{ card: EdukardCard; qty: number }> => {
      return studyCards
        .filter((sc) => {
          const qty = invByCardId[sc.id]?.quantity || 0;
          if (qty <= 0) return false;
          if (card.scope_collection_id && sc.collection_id !== card.scope_collection_id) return false;
          if (card.requirement_type === 'rarity_count' && card.requirement_rarity && sc.rarity !== card.requirement_rarity) {
            return false;
          }
          return true;
        })
        .map((sc) => ({ card: sc, qty: invByCardId[sc.id]?.quantity || 0 }));
    },
    [studyCards, invByCardId]
  );

  const evaluateCardRequirement = (card: EdukardCard): { canPlay: boolean; label: string | null } => {
    const ownedQty = invByCardId[card.id]?.quantity || 0;
    if (ownedQty < 1) return { canPlay: false, label: null };

    const coinCost = Math.max(0, Number(card.coin_cost) || 0);
    const walletCoins = wallet?.coins ?? 0;
    const hasEnoughCoins = walletCoins >= coinCost;
    const coinSuffix =
      coinCost > 0
        ? hasEnoughCoins
          ? t('student.req.coinSuffixOk', { cost: coinCost })
          : t('student.req.coinSuffixMissing', { cost: coinCost, coins: walletCoins })
        : '';

    if (card.requirement_type === 'same_card_copies' && card.requirement_count > 1) {
      const ok = ownedQty >= card.requirement_count && hasEnoughCoins;
      return {
        canPlay: ok,
        label: t('student.req.sameCardCopies', {
          count: card.requirement_count,
          have: ownedQty,
          coinSuffix,
        }),
      };
    }
    if (card.requirement_type === 'specific_card_copies' && card.requirement_card_id && card.requirement_count > 0) {
      const reqCard = cardsById[card.requirement_card_id];
      const have = invByCardId[card.requirement_card_id]?.quantity || 0;
      const ok = have >= card.requirement_count && hasEnoughCoins;
      return {
        canPlay: ok,
        label: t('student.req.specificCardCopies', {
          count: card.requirement_count,
          title: reqCard?.title || t('student.req.requiredCardFallback'),
          have,
          coinSuffix,
        }),
      };
    }
    if (card.requirement_type === 'rarity_mix' && card.requirement_rarities) {
      const eligible = getEligibleStudyCardsForPrivilege(card);
      const entries = (['common', 'rare', 'epic', 'legendary'] as CardRarity[])
        .map((r) => ({ r, need: Math.max(0, Number(card.requirement_rarities?.[r]) || 0) }))
        .filter((x) => x.need > 0);
      if (entries.length === 0) {
        return {
          canPlay: hasEnoughCoins,
          label:
            coinCost > 0
              ? t('student.req.costOnlyWithCoins', {
                  cost: coinCost,
                  missingCoins: hasEnoughCoins ? '' : t('student.req.missingCoinsInline', { coins: walletCoins }),
                })
              : t('student.req.costFreeDestroy'),
        };
      }
      const haveByR: Record<CardRarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
      eligible.forEach((x) => {
        haveByR[x.card.rarity] = (haveByR[x.card.rarity] || 0) + x.qty;
      });
      const ok = entries.every((x) => haveByR[x.r] >= x.need) && hasEnoughCoins;
      const parts = entries.map(
        (x) =>
          `${x.need} ${t(getRarityLabelKey(x.r, x.need > 1), undefined, RARITY_META[x.r].label)} (${haveByR[x.r]}/${x.need})`
      );
      return {
        canPlay: ok,
        label: card.scope_label
          ? t('student.req.sacrificeMixWithScope', {
              scope: card.scope_label,
              parts: parts.join(' + '),
              coinSuffix,
            })
          : t('student.req.sacrificeMix', {
              parts: parts.join(' + '),
              coinSuffix,
            }),
      };
    }
    if ((card.requirement_type === 'collection_count' || card.requirement_type === 'rarity_count') && card.requirement_count > 0) {
      const eligible = getEligibleStudyCardsForPrivilege(card);
      const have = eligible.reduce((sum, x) => sum + x.qty, 0);
      const ok = have >= card.requirement_count && hasEnoughCoins;
      const scopeSuffix = card.scope_label ? t('student.req.scopeSuffix', { scope: card.scope_label }) : '';
      const raritySuffix =
        card.requirement_type === 'rarity_count' && card.requirement_rarity
          ? ` (${t(getRarityLabelKey(card.requirement_rarity), undefined, RARITY_META[card.requirement_rarity].label)})`
          : '';
      return {
        canPlay: ok,
        label: t('student.req.sacrificeCount', {
          count: card.requirement_count,
          raritySuffix,
          scopeSuffix,
          have,
          coinSuffix,
        }),
      };
    }
    return {
      canPlay: hasEnoughCoins,
      label:
        coinCost > 0
          ? t('student.req.costOnlyWithCoins', {
              cost: coinCost,
              missingCoins: hasEnoughCoins ? '' : t('student.req.missingCoinsInline', { coins: walletCoins }),
            })
          : t('student.req.costFreeDestroy'),
    };
  };

  const handleOpenPack = async () => {
    if (!room || !studentKey || isOpeningPack) return;
    if (studyCards.length === 0) {
      alert(t('student.packsNoCollectionAlert'));
      return;
    }
    setIsOpeningPack(true);
    setDrawnCards(null);
    try {
      const targetColId =
        activeCollections.length === 1
          ? activeCollections[0].id
          : selectedPackCollectionId !== 'mixed'
          ? selectedPackCollectionId
          : null;

      let { data, error } = await supabase.rpc('edukard_open_pack', {
        p_room_id: room.id,
        p_student_key: studentKey,
        p_student_name: studentName.trim(),
        p_magrana_student_id: urlMagranaStudentId,
        p_collection_id: targetColId,
      });

      // Fallback si SQL v4 aún no está ejecutado (firma antigua de 4 parámetros)
      if (error && /function|p_collection_id|signature/i.test(error.message || '')) {
        const retry = await supabase.rpc('edukard_open_pack', {
          p_room_id: room.id,
          p_student_key: studentKey,
          p_student_name: studentName.trim(),
          p_magrana_student_id: urlMagranaStudentId,
        });
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        alert(error.message);
        return;
      }
      const cards = (data?.cards || []) as DrawnCard[];
      setDrawnCards(cards);
      if (cards.some((c) => c.rarity === 'legendary' || c.rarity === 'epic')) {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      } else {
        confetti({ particleCount: 35, spread: 55, origin: { y: 0.7 } });
      }
      await loadRoomData();
    } finally {
      setIsOpeningPack(false);
    }
  };

  const pickFlashQuestionForCard = (
    card: EdukardCard
  ): { bankQuestion: EdukardQuestion | null; legacyCard: EdukardCard | null } => {
    if (!room?.require_flash_on_play) return { bankQuestion: null, legacyCard: null };

    // 1. Prioridad: Preguntas de los Bancos de Preguntas activos en esta gamificación
    const validBankQuestions = roomQuestions.filter(
      (q) => q.question && Array.isArray(q.options) && q.options.length >= 2
    );
    if (validBankQuestions.length > 0) {
      return {
        bankQuestion: validBankQuestions[Math.floor(Math.random() * validBankQuestions.length)],
        legacyCard: null,
      };
    }

    // 2. Fallback legacy: preguntas antiguas asociadas a cartas si no hay bancos vinculados aún
    const discoveredWithQ = studyCards.filter(
      (c) =>
        Boolean(invByCardId[c.id]?.ever_owned) &&
        c.flash_question &&
        Array.isArray(c.flash_options) &&
        c.flash_options.length >= 2
    );
    if (card.scope_collection_id) {
      const scopedPool = discoveredWithQ.filter((c) => c.collection_id === card.scope_collection_id);
      if (scopedPool.length > 0) {
        return {
          bankQuestion: null,
          legacyCard: scopedPool[Math.floor(Math.random() * scopedPool.length)],
        };
      }
    }
    if (discoveredWithQ.length > 0) {
      return {
        bankQuestion: null,
        legacyCard: discoveredWithQ[Math.floor(Math.random() * discoveredWithQ.length)],
      };
    }
    return { bankQuestion: null, legacyCard: null };
  };

  const startPlayCardFlow = (card: EdukardCard) => {
    setPlayingCard(card);
    const mixEntries =
      card.requirement_type === 'rarity_mix' && card.requirement_rarities
        ? (['common', 'rare', 'epic', 'legendary'] as CardRarity[])
            .map((r) => ({ r, need: Math.max(0, Number(card.requirement_rarities?.[r]) || 0) }))
            .filter((x) => x.need > 0)
        : [];
    const needsCustomSacrifice =
      card.consume_requirements &&
      ((mixEntries.length > 0) ||
        ((card.requirement_type === 'collection_count' || card.requirement_type === 'rarity_count') &&
          card.requirement_count > 0));

    const picked = pickFlashQuestionForCard(card);
    setPlayFlashBankQuestion(picked.bankQuestion);
    setPlayFlashCard(picked.legacyCard);
    const hasFlash = Boolean(picked.bankQuestion || picked.legacyCard);

    if (needsCustomSacrifice) {
      const eligible = getEligibleStudyCardsForPrivilege(card);
      if (mixEntries.length > 0) {
        const merged: Record<string, number> = {};
        mixEntries.forEach(({ r, need }) => {
          const ofRarity = eligible.filter((x) => x.card.rarity === r);
          const pickedForR = computeSmartSacrifice(ofRarity, need);
          Object.entries(pickedForR).forEach(([cid, cnt]) => {
            merged[cid] = (merged[cid] || 0) + cnt;
          });
        });
        setSacrificeSelection(merged);
      } else {
        const smart = computeSmartSacrifice(eligible, card.requirement_count);
        setSacrificeSelection(smart);
      }
      setPlayStep('sacrifice');
    } else {
      setSacrificeSelection({});
      setPlayStep(hasFlash ? 'flash' : 'confirm');
    }
  };

  const executePlayCardRpc = async (selectedFlashOptionIdx: number | null) => {
    if (!room || !playingCard || !studentKey || isPlaying) return;
    setIsPlaying(true);
    try {
      const sacrificedArr = Object.entries(sacrificeSelection)
        .filter(([, count]) => count > 0)
        .map(([card_id, count]) => ({ card_id, count }));

      const flashPassedForRpc = playFlashBankQuestion
        ? selectedFlashOptionIdx === playFlashBankQuestion.correct_index
        : playFlashCard === null
        ? true
        : false;

      const { data, error } = await supabase.rpc('edukard_play_card', {
        p_room_id: room.id,
        p_student_key: studentKey,
        p_student_name: studentName.trim(),
        p_card_id: playingCard.id,
        p_flash_passed: flashPassedForRpc,
        p_flash_card_id: playFlashBankQuestion ? null : playFlashCard ? playFlashCard.id : null,
        p_flash_selected_index: playFlashBankQuestion ? selectedFlashOptionIdx : selectedFlashOptionIdx,
        p_sacrificed_cards: sacrificedArr.length > 0 ? sacrificedArr : null,
        p_flash_question_id: playFlashBankQuestion ? playFlashBankQuestion.id : null,
      });

      if (error) {
        alert(error.message);
        return;
      }

      if (data?.flash_failed) {
        setPlayResultBanner({
          kind: 'danger',
          text: t('student.banner.flashFailed', { title: playingCard.title }),
        });
      } else if ((data?.coins_awarded || 0) > 0) {
        setPlayResultBanner({
          kind: 'success',
          text: t('student.banner.coinsAwarded', {
            title: playingCard.title,
            coins: data.coins_awarded,
          }),
        });
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
      } else {
        const consumedList = Array.isArray(data?.consumed)
          ? data.consumed.map((c: any) => `${c.title} (x${c.count})`).join(', ')
          : playingCard.title;
        const coinsPart =
          (data?.coins_spent || 0) > 0
            ? t('student.banner.spentCoinsPart', { coins: data.coins_spent })
            : '';
        const validationPart = playingCard.requires_teacher_validation
          ? t('student.banner.sentToTeacher')
          : '';
        setPlayResultBanner({
          kind: 'success',
          text: t('student.banner.playedSuccess', {
            title: playingCard.title,
            consumed: consumedList,
            coinsPart,
            validationPart,
          }),
        });
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
      }

      setPlayingCard(null);
      setPlayFlashCard(null);
      setPlayFlashBankQuestion(null);
      setSacrificeSelection({});
      await loadRoomData();
    } finally {
      setIsPlaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        {t('student.loading')}
      </div>
    );
  }

  if (errorMsg || !room) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-white/10 p-8 text-center space-y-3">
          <div className="text-4xl">🃏</div>
          <h2 className="text-lg font-extrabold text-white">{t('student.roomNotFoundTitle')}</h2>
          <p className="text-xs text-slate-400">{errorMsg}</p>
        </div>
      </div>
    );
  }

  if (!studentName.trim()) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative">
        <div className="fixed top-4 right-4 z-30">
          <LanguageSelector compact />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!nameInput.trim()) return;
            localStorage.setItem('edukard_student_name', nameInput.trim());
            setStudentName(nameInput.trim());
          }}
          className="max-w-md w-full rounded-3xl bg-slate-900 border border-white/15 p-7 space-y-4 shadow-2xl"
        >
          <div className="text-center space-y-1">
            <div className="text-4xl">🃏</div>
            <h1 className="text-xl font-black text-white">{room.title}</h1>
            <p className="text-xs text-slate-400">{t('student.enterNamePrompt')}</p>
          </div>
          <input
            type="text"
            required
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t('student.enterNamePlaceholder')}
            className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-black text-sm cursor-pointer"
          >
            {t('student.enterAlbumBtn')}
          </button>
        </form>
      </div>
    );
  }

  const ownedPrivilegeCards = privilegeCards.filter((c) => (invByCardId[c.id]?.quantity || 0) > 0);
  const filteredAlbumStudyCards =
    albumCollectionFilter === 'all'
      ? studyCards
      : studyCards.filter((c) => c.collection_id === albumCollectionFilter);

  const selectedPackLabel =
    activeCollections.length === 1
      ? activeCollections[0].subject || activeCollections[0].title
      : selectedPackCollectionId === 'mixed'
      ? t('student.packsMixedLabel')
      : (() => {
          const found = activeCollections.find((c) => c.id === selectedPackCollectionId);
          return found ? `${found.subject || found.title} — ${found.title}` : t('student.packsMixedShort');
        })();

  const selectedSacrificeTotal = Object.values(sacrificeSelection).reduce((a, b) => a + b, 0);
  const isRarityMixPlay = playingCard?.requirement_type === 'rarity_mix' && Boolean(playingCard?.requirement_rarities);
  const requiredMixMap: Record<CardRarity, number> = {
    common: Math.max(0, Number(playingCard?.requirement_rarities?.common) || 0),
    rare: Math.max(0, Number(playingCard?.requirement_rarities?.rare) || 0),
    epic: Math.max(0, Number(playingCard?.requirement_rarities?.epic) || 0),
    legendary: Math.max(0, Number(playingCard?.requirement_rarities?.legendary) || 0),
  };
  const selectedByRarity: Record<CardRarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
  Object.entries(sacrificeSelection).forEach(([cid, cnt]) => {
    const c = cardsById[cid];
    if (c && cnt > 0) selectedByRarity[c.rarity] = (selectedByRarity[c.rarity] || 0) + cnt;
  });
  const totalSacrificeNeeded = isRarityMixPlay
    ? requiredMixMap.common + requiredMixMap.rare + requiredMixMap.epic + requiredMixMap.legendary
    : playingCard?.requirement_count || 0;
  const isSacrificeComplete = isRarityMixPlay
    ? (['common', 'rare', 'epic', 'legendary'] as CardRarity[]).every(
        (r) => selectedByRarity[r] === requiredMixMap[r]
      )
    : selectedSacrificeTotal === totalSacrificeNeeded;
  const eligibleForCurrentPlay = playingCard
    ? getEligibleStudyCardsForPrivilege(playingCard).filter(
        ({ card: sc }) => !isRarityMixPlay || requiredMixMap[sc.rarity] > 0
      )
    : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Cabecera Alumno */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-xl">
              🃏
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white leading-tight">{room.title}</h1>
              <p className="text-xs text-slate-400">
                {t('student.headerAlbumProgress', {
                  name: studentName,
                  discovered: discoveredStudyCount,
                  total: studyCards.length,
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSelector compact />
            <div className="px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-black text-sm inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              <span>{wallet?.coins ?? 0}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {playResultBanner && (
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
              playResultBanner.kind === 'danger'
                ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
            }`}
          >
            <span>{playResultBanner.text}</span>
            <button
              type="button"
              onClick={() => setPlayResultBanner(null)}
              className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navegación principal */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('packs')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
              tab === 'packs' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 border border-white/10'
            }`}
          >
            <PackageOpen className="w-4 h-4" />
            <span>{t('student.tabPacks')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('hand')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
              tab === 'hand' ? 'bg-rose-500 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{t('student.tabPrivileges', { count: ownedPrivilegeCards.length })}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('album')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
              tab === 'album' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>
              {t('student.tabAlbum', {
                discovered: discoveredStudyCount,
                total: studyCards.length,
              })}
            </span>
          </button>
        </div>

        {/* TAB 1: SOBRES */}
        {tab === 'packs' && (
          <section className="space-y-6">
            <div className="rounded-3xl bg-gradient-to-br from-indigo-950/80 via-slate-900 to-purple-950/60 border border-indigo-400/30 p-6 sm:p-7 text-center space-y-4 shadow-2xl">
              <div className="text-6xl">🎁</div>
              <div>
                <h2 className="text-2xl font-black text-white">{t('student.packsTitle')}</h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  {t('student.packsDescPrefix')}{' '}
                  <strong>{t('student.packsDescHighlight', { count: room.cards_per_pack })}</strong>{' '}
                  {t('student.packsDescSuffix')}
                </p>
              </div>

              {/* Selector de colección/asignatura cuando hay varias colecciones activas */}
              {activeCollections.length > 1 && (
                <div className="max-w-2xl mx-auto pt-1 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    {t('student.packsChoosePrompt')}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPackCollectionId('mixed')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        selectedPackCollectionId === 'mixed'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
                          : 'bg-slate-900/90 text-slate-200 border-white/15 hover:border-amber-400/60'
                      }`}
                    >
                      {t('student.packsMixedBtn')}
                    </button>
                    {activeCollections.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setSelectedPackCollectionId(col.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                          selectedPackCollectionId === col.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
                            : 'bg-slate-900/90 text-slate-200 border-white/15 hover:border-amber-400/60'
                        }`}
                      >
                        📚 {col.subject ? `${col.subject}: ` : ''}
                        {col.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {studyCards.length === 0 ? (
                <div className="max-w-md mx-auto p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 font-semibold">
                  {t('student.packsNoCollection')}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isOpeningPack || (wallet?.coins ?? 0) < room.pack_cost}
                  onClick={handleOpenPack}
                  className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-40 text-slate-950 font-black text-sm shadow-xl transition cursor-pointer"
                >
                  {isOpeningPack
                    ? t('student.packsOpeningBtn')
                    : (wallet?.coins ?? 0) < room.pack_cost
                    ? t('student.packsNeedCoinsBtn', {
                        cost: room.pack_cost,
                        coins: wallet?.coins ?? 0,
                      })
                    : t('student.packsOpenBtn', {
                        pack: selectedPackLabel,
                        cost: room.pack_cost,
                      })}
                </button>
              )}

              <div className="flex flex-wrap justify-center gap-2 text-[10px] font-semibold opacity-80 pt-1">
                {(['common', 'rare', 'epic', 'legendary'] as const).map((r) => (
                  <span key={r} className={`px-2 py-0.5 rounded-full ${RARITY_META[r].badge}`}>
                    {t(getRarityLabelKey(r), undefined, RARITY_META[r].label)}: {RARITY_META[r].prob}
                  </span>
                ))}
              </div>
            </div>

            {drawnCards && drawnCards.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  {t('student.packsDrawnTitle')}
                </h3>
                <div className="max-w-3xl mx-auto grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {drawnCards.map((dc, idx) => {
                    const fullCard = cardsById[dc.card_id] || ({
                      id: dc.card_id,
                      title: dc.title,
                      summary: dc.summary,
                      rarity: dc.rarity,
                      kind: dc.kind,
                      icon: dc.icon,
                      color: dc.color,
                      image_url: dc.image_url || null,
                    } as EdukardCard);
                    return (
                      <div key={`${dc.card_id}-${idx}`} className="animate-card-pop" style={{ animationDelay: `${idx * 120}ms` }}>
                        <CardVisual
                          card={fullCard}
                          quantity={dc.new_quantity}
                          isNew={dc.is_new}
                          everOwned={true}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: CARTAS DE PRIVILEGIO */}
        {tab === 'hand' && (
          <section className="space-y-5">
            {ownedPrivilegeCards.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 bg-slate-900/40 p-10 text-center space-y-3">
                <div className="text-4xl">⭐</div>
                <h3 className="text-base font-extrabold text-white">{t('student.handEmptyTitle')}</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {t('student.handEmptyDesc')}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('packs')}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <PackageOpen className="w-4 h-4" />
                  <span>{t('student.handGoToPacksBtn')}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {ownedPrivilegeCards.map((card) => {
                  const qty = invByCardId[card.id]?.quantity || 0;
                  const evalReq = evaluateCardRequirement(card);
                  return (
                    <CardVisual
                      key={card.id}
                      card={card}
                      quantity={qty}
                      everOwned={true}
                      requirementLabel={evalReq.label}
                      canPlay={evalReq.canPlay}
                      onPlayClick={() => startPlayCardFlow(card)}
                    />
                  );
                })}
              </div>
            )}

            {redemptions.length > 0 && (
              <div className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  {t('student.historyTitle')}
                </h3>
                {redemptions.map((red) => (
                  <div
                    key={red.id}
                    className="p-3 rounded-xl bg-slate-950 border border-white/10 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-white">{red.card_title}</span>
                        {red.scope_label && (
                          <span className="ml-2 text-[10px] font-bold text-indigo-300">({red.scope_label})</span>
                        )}
                        {(red.coins_spent || 0) > 0 && (
                          <span className="ml-2 text-[10px] font-bold text-amber-300">· −{red.coins_spent} 🪙</span>
                        )}
                        {red.refunded && (
                          <span className="ml-2 text-[10px] text-emerald-300">
                            ·{' '}
                            {(red.coins_spent || 0) > 0
                              ? t('student.historyRefundedCardsAndCoins')
                              : t('student.historyRefundedCards')}
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-extrabold px-2 py-0.5 rounded-lg shrink-0 ${
                          red.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : red.status === 'rejected'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {red.status === 'approved'
                          ? t('student.historyStatusApproved')
                          : red.refunded
                          ? t('student.historyStatusRejectedRefunded')
                          : red.status === 'rejected'
                          ? t('student.historyStatusDestroyedFlash')
                          : t('student.historyStatusPending')}
                      </span>
                    </div>
                    {red.teacher_note && !red.teacher_note.includes('Flash fallada') && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 font-semibold">
                        {t('student.historyTeacherNote', { note: red.teacher_note })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ÁLBUM DE REPASO */}
        {tab === 'album' && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-slate-900 border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-white">{t('student.albumTitle')}</h3>
                  <p className="text-xs text-slate-400">
                    {t('student.albumCopiesPrefix')}{' '}
                    <strong className="text-amber-300">{totalOwnedStudyCopies}</strong>{' '}
                    {t('student.albumCopiesSuffix')}
                  </p>
                </div>
                <span className="text-xs font-black px-3 py-1.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  {t('student.albumDiscoveredBadge', {
                    discovered: discoveredStudyCount,
                    total: studyCards.length,
                  })}
                </span>
              </div>

              {activeCollections.length > 1 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setAlbumCollectionFilter('all')}
                    className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                      albumCollectionFilter === 'all'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {t('student.albumFilterAll', { count: studyCards.length })}
                  </button>
                  {activeCollections.map((col) => {
                    const count = studyCards.filter((c) => c.collection_id === col.id).length;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setAlbumCollectionFilter(col.id)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                          albumCollectionFilter === col.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {col.subject ? `${col.subject}: ` : ''}
                        {col.title} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {filteredAlbumStudyCards.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-xs text-slate-400">
                {t('student.albumNoCollection')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredAlbumStudyCards.map((card) => {
                  const inv = invByCardId[card.id];
                  return (
                    <CardVisual
                      key={card.id}
                      card={card}
                      quantity={inv?.quantity ?? 0}
                      everOwned={Boolean(inv?.ever_owned)}
                      onStudyClick={
                        inv?.ever_owned && card.flash_question
                          ? () => {
                              setStudyCard(card);
                              setStudyPickedOpt(null);
                            }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      <StudentRoomModals
        studyCard={studyCard}
        setStudyCard={setStudyCard}
        studyPickedOpt={studyPickedOpt}
        setStudyPickedOpt={setStudyPickedOpt}
        playingCard={playingCard}
        setPlayingCard={setPlayingCard}
        isPlaying={isPlaying}
        playStep={playStep}
        setPlayStep={setPlayStep}
        totalSacrificeNeeded={totalSacrificeNeeded}
        isRarityMixPlay={isRarityMixPlay}
        requiredMixMap={requiredMixMap}
        selectedByRarity={selectedByRarity}
        isSacrificeComplete={isSacrificeComplete}
        selectedSacrificeTotal={selectedSacrificeTotal}
        eligibleForCurrentPlay={eligibleForCurrentPlay}
        sacrificeSelection={sacrificeSelection}
        setSacrificeSelection={setSacrificeSelection}
        playFlashBankQuestion={playFlashBankQuestion}
        playFlashCard={playFlashCard}
        executePlayCardRpc={executePlayCardRpc}
      />
    </div>
  );
}
