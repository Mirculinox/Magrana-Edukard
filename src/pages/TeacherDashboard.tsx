import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Plus, Copy, Check, Trash2, Coins, ShieldCheck,
  BookOpen, Layers, Users, ExternalLink, LogOut, Settings, UserPlus,
  Menu, X, Globe, Lock, Hash, Download, Search, Eye, Edit3, Link2,
  ArrowLeft, ArrowRight, HelpCircle
} from 'lucide-react';
import { CommunityPreviewExitModal, LanguageSelector, useMagranaI18n, type CommunityExitReason } from '@magrana/ui';
import { supabase } from '../utils/supabase';
import { useAuth } from '../context/AuthContext';
import { getRarityLabelKey } from '../i18n/messages';
import AiCollectionModal from '../components/AiCollectionModal';
import CollectionCardsModal from '../components/CollectionCardsModal';
import QuestionBankManager from '../components/QuestionBankManager';
import CardVisual from '../components/CardVisual';
import CardImageInput from '../components/CardImageInput';
import { HelpGuideButton } from '../components/HelpGuideButton';
import { EdukardExploreTab } from '../components/EdukardExploreTab';
import { EdukardCollectionsTab } from '../components/EdukardCollectionsTab';
import { EdukardRoomContentTab } from '../components/EdukardRoomContentTab';
import { EdukardRoomStudentsTab } from '../components/EdukardRoomStudentsTab';
import { EdukardPrivilegeCatalogAndCreate } from '../components/EdukardPrivilegeCatalogAndCreate';
import { EdukardPrivilegeCardsList } from '../components/EdukardPrivilegeCardsList';
import { EdukardRoomSettingsTab } from '../components/EdukardRoomSettingsTab';
import { EdukardRoomsListView } from '../components/EdukardRoomsListView';
import { DEFAULT_PRIVILEGE_CARDS, PRIVILEGE_TEMPLATE_CATALOG, generateRoomCode, type DefaultPrivilegeCardTemplate } from '../utils/defaultPrivileges';
import {
  type ControlClassInfo,
  type ControlCourse,
} from '../utils/calendarEconomy';
import {
  mergeWalletsWithControlRoster,
  type ControlStudentRosterRow,
  type MergedRoomStudent,
} from '../utils/edukardRosterSync';
import {
  RARITY_META,
  type CardEffectType,
  type CardRarity,
  type EdukardRoom,
  type EdukardCollection,
  type EdukardQuestionBank,
  type EdukardCard,
  type EdukardWallet,
  type EdukardRedemption,
  type RequirementType,
} from '../types/edukard';

export default function TeacherDashboard() {
  const { user, logout } = useAuth();
  const { t } = useMagranaI18n();
  const [rooms, setRooms] = useState<EdukardRoom[]>([]);
  const [roomSummaries, setRoomSummaries] = useState<
    Record<
      string,
      {
        collections: number;
        classes: number;
        classNames: string[];
        students: number;
        pendingRedemptions: number;
        latestPending?: { studentName: string; cardTitle: string } | null;
        privileges: number;
      }
    >
  >({});
  const [sharedRoomIds, setSharedRoomIds] = useState<Set<string>>(new Set());
  const [myUserCode, setMyUserCode] = useState<string>('');
  const [copiedUserCode, setCopiedUserCode] = useState(false);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [inviteStatusMsg, setInviteStatusMsg] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [controlClasses, setControlClasses] = useState<ControlClassInfo[]>([]);
  const [controlCourses, setControlCourses] = useState<ControlCourse[]>([]);
  const [collections, setCollections] = useState<EdukardCollection[]>([]);
  const [collectionCardCounts, setCollectionCardCounts] = useState<Record<string, number>>({});
  const [questionBanks, setQuestionBanks] = useState<EdukardQuestionBank[]>([]);
  const [questionBankCounts, setQuestionBankCounts] = useState<Record<string, number>>({});
  const [communityCollections, setCommunityCollections] = useState<EdukardCollection[]>([]);
  const [exploreQuery, setExploreQuery] = useState('');
  const [roomSearch, setRoomSearch] = useState('');
  const [collectionSearch, setCollectionSearch] = useState('');
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [cloneNotice, setCloneNotice] = useState<string | null>(null);
  const [editingTagsColId, setEditingTagsColId] = useState<string | null>(null);
  const [editingTagsValue, setEditingTagsValue] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'rooms' | 'collections' | 'questions' | 'explore'>(() => {
    if (typeof window !== 'undefined') {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t === 'explore' || t === 'community') return 'explore';
      if (t === 'collections' || t === 'questions') return t;
    }
    return 'rooms';
  });
  const [roomSubTab, setRoomSubTab] = useState<'students' | 'privileges' | 'content' | 'settings'>('students');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Room details
  const [linkedCollectionIds, setLinkedCollectionIds] = useState<Set<string>>(new Set());
  const [roomActiveCollections, setRoomActiveCollections] = useState<EdukardCollection[]>([]);
  const [linkedQuestionBankIds, setLinkedQuestionBankIds] = useState<Set<string>>(new Set());
  const [roomActiveQuestionBanks, setRoomActiveQuestionBanks] = useState<EdukardQuestionBank[]>([]);
  const [roomLinkedClassIds, setRoomLinkedClassIds] = useState<Set<string>>(new Set());
  const [roomPrivilegeCards, setRoomPrivilegeCards] = useState<EdukardCard[]>([]);
  const [roomStudyCards, setRoomStudyCards] = useState<EdukardCard[]>([]);
  const [wallets, setWallets] = useState<EdukardWallet[]>([]);
  const [controlRoster, setControlRoster] = useState<ControlStudentRosterRow[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [roomInventory, setRoomInventory] = useState<
    Array<{ student_key: string; card_id: string; quantity: number; ever_owned: boolean }>
  >([]);
  const [extraInventoryCards, setExtraInventoryCards] = useState<EdukardCard[]>([]);
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(null);
  const [giveCardId, setGiveCardId] = useState<string>('');
  const [customCoinDelta, setCustomCoinDelta] = useState<number>(10);
  const [adjustingCard, setAdjustingCard] = useState<string | null>(null);
  const [redemptions, setRedemptions] = useState<EdukardRedemption[]>([]);
  const [validationFilter, setValidationFilter] = useState<'all' | 'mine'>('all');
  const [redemptionNotes, setRedemptionNotes] = useState<Record<string, string>>({});

  // Mini-calculadora de economía docente (Ajustes — sincronizada con Magrana Control o manual)
  const [calcMode, setCalcMode] = useState<'auto' | 'manual'>('auto');
  const [calcSelectedClassId, setCalcSelectedClassId] = useState<string>('');
  const [calcScope, setCalcScope] = useState<string>('remaining');
  const [calcDualWeeks, setCalcDualWeeks] = useState<number>(0);
  const [calcRecoveryWeeks, setCalcRecoveryWeeks] = useState<number>(2);
  const [calcWeeks, setCalcWeeks] = useState<number>(16);
  const [calcSessionsPerWeek, setCalcSessionsPerWeek] = useState<number>(3);
  const [calcCollections, setCalcCollections] = useState<number>(1);
  const [calcColsOverride, setCalcColsOverride] = useState<boolean>(false);

  // Modals & forms
  const [showAiModal, setShowAiModal] = useState(false);
  const [inspectingCollection, setInspectingCollection] = useState<{
    col: EdukardCollection;
    readOnly: boolean;
    openedAt?: number;
  } | null>(null);
  const [exitPromptCol, setExitPromptCol] = useState<{ col: EdukardCollection; openedAt: number } | null>(null);
  const [submittingExitFeedback, setSubmittingExitFeedback] = useState(false);
  const [showNewRoomForm, setShowNewRoomForm] = useState(false);
  const [editRoomTitle, setEditRoomTitle] = useState('');
  const [editRoomSubject, setEditRoomSubject] = useState('');
  const [editRoomPackCost, setEditRoomPackCost] = useState(30);
  const [editRoomStartCoins, setEditRoomStartCoins] = useState(60);
  const [editRoomRequireFlash, setEditRoomRequireFlash] = useState(true);
  const [draftRewards, setDraftRewards] = useState({
    actimagen: 20,
    examenes: 25,
    colab: 20,
    control_positive: 10,
  });
  const [showPrivilegeCatalog, setShowPrivilegeCatalog] = useState(false);
  const [showNewPrivilegeForm, setShowNewPrivilegeForm] = useState(false);
  const [previewPrivCard, setPreviewPrivCard] = useState<EdukardCard | null>(null);
  const [newPrivTitle, setNewPrivTitle] = useState('');
  const [newPrivSummary, setNewPrivSummary] = useState('');
  const [newPrivIcon, setNewPrivIcon] = useState('⭐');
  const [newPrivImageUrl, setNewPrivImageUrl] = useState('');
  const [newPrivRarity, setNewPrivRarity] = useState<CardRarity>('rare');
  const [newPrivReqType, setNewPrivReqType] = useState<RequirementType>('rarity_mix');
  const [newPrivReqCount, setNewPrivReqCount] = useState(3);
  const [newPrivReqRarity, setNewPrivReqRarity] = useState<CardRarity>('rare');
  const [newPrivReqCardId, setNewPrivReqCardId] = useState<string>('');
  const [newPrivCoinCost, setNewPrivCoinCost] = useState<number>(0);
  const [newPrivReqMix, setNewPrivReqMix] = useState<Record<CardRarity, number>>({
    common: 2,
    rare: 1,
    epic: 0,
    legendary: 0,
  });
  const [newPrivScopeColId, setNewPrivScopeColId] = useState<string>('');
  const [newPrivEffectType, setNewPrivEffectType] = useState<CardEffectType>('manual');
  const [newPrivEffectCoins, setNewPrivEffectCoins] = useState<number>(20);
  const [newRoomTitle, setNewRoomTitle] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('edukard_draft_new_room_v1') || '{}').title || '';
    } catch {
      return '';
    }
  });
  const [newRoomSubject, setNewRoomSubject] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('edukard_draft_new_room_v1') || '{}').subject || '';
    } catch {
      return '';
    }
  });
  const [newRoomPackCost, setNewRoomPackCost] = useState(() => {
    try {
      return Number(JSON.parse(localStorage.getItem('edukard_draft_new_room_v1') || '{}').packCost) || 30;
    } catch {
      return 30;
    }
  });
  const [newRoomStartCoins, setNewRoomStartCoins] = useState(() => {
    try {
      const val = JSON.parse(localStorage.getItem('edukard_draft_new_room_v1') || '{}').startCoins;
      return typeof val === 'number' ? val : 60;
    } catch {
      return 60;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        'edukard_draft_new_room_v1',
        JSON.stringify({
          title: newRoomTitle,
          subject: newRoomSubject,
          packCost: newRoomPackCost,
          startCoins: newRoomStartCoins,
        })
      );
    } catch {
      // ignore
    }
  }, [newRoomTitle, newRoomSubject, newRoomPackCost, newRoomStartCoins]);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const urlTheme = new URLSearchParams(window.location.search).get('theme');
      if (urlTheme === 'dark' || urlTheme === 'light') {
        localStorage.setItem('magrana_edukard_theme', urlTheme);
        localStorage.setItem('magrana_theme', urlTheme);
        return urlTheme === 'dark';
      }
      const saved = localStorage.getItem('magrana_edukard_theme') || localStorage.getItem('magrana_theme');
      return saved === 'dark';
    }
    return false;
  });

  useEffect(() => {
    const apply = (dark: boolean) => {
      setIsDarkMode(dark);
      if (dark) {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
      }
    };
    apply(isDarkMode);

    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'MAGRANA_REQUEST_THEME' }, '*');
    }
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'MAGRANA_THEME_CHANGE' && (e.data.theme === 'dark' || e.data.theme === 'light')) {
        const dark = e.data.theme === 'dark';
        localStorage.setItem('magrana_edukard_theme', e.data.theme);
        localStorage.setItem('magrana_theme', e.data.theme);
        apply(dark);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const loadBase = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [roomsRes, collabAcceptedRes, colsRes, cardsRes, clsRes, myCodeRes] = await Promise.all([
        supabase.from('edukard_rooms').select('*').eq('teacher_id', user.id).order('created_at', { ascending: false }),
        supabase
          .from('edukard_room_collaborators')
          .select('room_id')
          .eq('collaborator_id', user.id)
          .eq('status', 'accepted'),
        supabase.from('edukard_collections').select('*').eq('teacher_id', user.id).order('created_at', { ascending: false }),
        supabase.from('edukard_cards').select('id, collection_id').eq('teacher_id', user.id).eq('kind', 'study'),
        supabase
          .from('app_data')
          .select('id, collection_name, payload')
          .eq('user_id', user.id)
          .in('collection_name', ['classes', 'courses', 'academic_terms', 'holidays']),
        supabase.rpc('edukard_ensure_teacher_code', {
          p_display_name: user.name || 'Docente',
          p_email: user.email || null,
        }),
      ]);

      if (myCodeRes.data?.user_code) {
        setMyUserCode(myCodeRes.data.user_code);
      }

      const ownRooms = (roomsRes.data || []) as EdukardRoom[];
      const sharedIds = (collabAcceptedRes.data || []).map((x: any) => x.room_id).filter(Boolean);
      let sharedRooms: EdukardRoom[] = [];
      if (sharedIds.length > 0) {
        const { data: sRooms } = await supabase.from('edukard_rooms').select('*').in('id', sharedIds);
        sharedRooms = (sRooms || []) as EdukardRoom[];
      }
      setSharedRoomIds(new Set(sharedIds));

      const mergedMap = new Map<string, EdukardRoom>();
      [...ownRooms, ...sharedRooms].forEach((r) => mergedMap.set(r.id, r));
      const rList = Array.from(mergedMap.values());
      setRooms(rList);
      setCollections((colsRes.data || []) as EdukardCollection[]);
      const appDataRows = (clsRes.data || []) as Array<{ id: string; collection_name: string; payload: any }>;
      const rawClasses = appDataRows.filter((r) => r.collection_name === 'classes');
      const rawCourses = appDataRows.filter((r) => r.collection_name === 'courses');
      const rawTerms = appDataRows.filter((r) => r.collection_name === 'academic_terms');
      const rawHolidays = appDataRows.filter((r) => r.collection_name === 'holidays');

      const parsedCourses: ControlCourse[] = rawCourses.map((co) => ({
        id: String(co.id),
        name: co.payload?.name || 'Curso',
        terms: rawTerms
          .filter((t) => String(t.payload?.course_id || '') === String(co.id))
          .map((t) => ({
            id: String(t.id),
            name: t.payload?.name || 'Trimestre',
            startDate: String(t.payload?.start_date || t.payload?.startDate || ''),
            endDate: String(t.payload?.end_date || t.payload?.endDate || ''),
          }))
          .filter((t) => t.startDate && t.endDate)
          .sort((a, b) => a.startDate.localeCompare(b.startDate)),
        holidays: rawHolidays
          .filter((h) => String(h.payload?.course_id || '') === String(co.id))
          .map((h) => ({
            id: String(h.id),
            name: h.payload?.name || 'Festivo',
            startDate: String(h.payload?.start_date || h.payload?.startDate || ''),
            endDate: String(h.payload?.end_date || h.payload?.endDate || '') || undefined,
          }))
          .filter((h) => h.startDate),
      }));
      setControlCourses(parsedCourses);

      const parsedClasses: ControlClassInfo[] = rawClasses
        .filter((c) => !c.payload?.is_archived)
        .map((c) => ({
          id: String(c.id),
          name: c.payload?.name || 'Clase',
          subject: c.payload?.subject || '',
          courseId: c.payload?.course_id ? String(c.payload.course_id) : null,
          level: c.payload?.level || null,
          schedule: c.payload?.schedule || null,
        }));
      setControlClasses(parsedClasses);

      const classNameById = new Map<string, string>(parsedClasses.map((c) => [c.id, c.name]));

      if (rList.length > 0) {
        const roomIds = rList.map((r) => r.id);
        const [sumRc, sumLinks, sumWallets, sumPending, sumPrivs] = await Promise.all([
          supabase.from('edukard_room_collections').select('room_id').in('room_id', roomIds),
          supabase.from('edukard_class_links').select('room_id, class_id').in('room_id', roomIds),
          supabase.from('edukard_wallets').select('room_id').in('room_id', roomIds),
          supabase
            .from('edukard_redemptions')
            .select('room_id, student_name, card_title')
            .in('room_id', roomIds)
            .eq('status', 'pending')
            .order('created_at', { ascending: false }),
          supabase.from('edukard_cards').select('room_id, is_active').in('room_id', roomIds).eq('kind', 'privilege'),
        ]);

        const nextSummaries: typeof roomSummaries = {};
        rList.forEach((r) => {
          nextSummaries[r.id] = {
            collections: 0,
            classes: 0,
            classNames: [],
            students: 0,
            pendingRedemptions: 0,
            latestPending: null,
            privileges: 0,
          };
        });

        (sumRc.data || []).forEach((row: any) => {
          if (nextSummaries[row.room_id]) nextSummaries[row.room_id].collections += 1;
        });
        (sumWallets.data || []).forEach((row: any) => {
          if (nextSummaries[row.room_id]) nextSummaries[row.room_id].students += 1;
        });
        (sumPending.data || []).forEach((row: any) => {
          const s = nextSummaries[row.room_id];
          if (!s) return;
          s.pendingRedemptions += 1;
          if (!s.latestPending) {
            s.latestPending = {
              studentName: row.student_name || 'Alumno',
              cardTitle: row.card_title || 'Privilegio',
            };
          }
        });
        (sumPrivs.data || []).forEach((row: any) => {
          if (nextSummaries[row.room_id] && row.is_active !== false) {
            nextSummaries[row.room_id].privileges += 1;
          }
        });
        (sumLinks.data || []).forEach((row: any) => {
          const s = nextSummaries[row.room_id];
          if (!s) return;
          s.classes += 1;
          const cname = classNameById.get(String(row.class_id));
          if (cname && !s.classNames.includes(cname)) s.classNames.push(cname);
        });
        rList.forEach((r) => {
          const s = nextSummaries[r.id];
          if (s && s.classes === 0 && r.magrana_class_id) {
            s.classes = 1;
            const cname = classNameById.get(String(r.magrana_class_id));
            if (cname) s.classNames.push(cname);
          }
        });
        setRoomSummaries(nextSummaries);
      } else {
        setRoomSummaries({});
      }

      const counts: Record<string, number> = {};
      (cardsRes.data || []).forEach((c: any) => {
        if (c.collection_id) counts[c.collection_id] = (counts[c.collection_id] || 0) + 1;
      });
      setCollectionCardCounts(counts);

      // Cargar bancos de preguntas propios (SQL v5)
      try {
        const [banksRes, qRowsRes] = await Promise.all([
          supabase
            .from('edukard_question_banks')
            .select('*')
            .eq('teacher_id', user.id)
            .order('created_at', { ascending: false }),
          supabase.from('edukard_questions').select('id, bank_id').eq('teacher_id', user.id),
        ]);
        if (!banksRes.error) {
          setQuestionBanks((banksRes.data || []) as EdukardQuestionBank[]);
          const qCounts: Record<string, number> = {};
          (qRowsRes.data || []).forEach((q: any) => {
            if (q.bank_id) qCounts[q.bank_id] = (qCounts[q.bank_id] || 0) + 1;
          });
          setQuestionBankCounts(qCounts);
        }
      } catch {
        // Si SQL v5 aún no se ha ejecutado, ignorar sin romper el panel
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadRoomDetail = useCallback(async (roomId: string) => {
    const [rcRes, privRes, walletsRes, redRes, collabRes, invRes, classLinksRes, rqbRes] = await Promise.all([
      supabase.from('edukard_room_collections').select('collection_id').eq('room_id', roomId),
      supabase.from('edukard_cards').select('*').eq('room_id', roomId).order('created_at', { ascending: true }),
      supabase.from('edukard_wallets').select('*').eq('room_id', roomId).order('total_coins_earned', { ascending: false }),
      supabase.from('edukard_redemptions').select('*').eq('room_id', roomId).order('created_at', { ascending: false }),
      supabase.from('edukard_room_collaborators').select('*').eq('room_id', roomId).order('created_at', { ascending: false }),
      supabase.from('edukard_inventory').select('student_key, card_id, quantity, ever_owned').eq('room_id', roomId),
      supabase.from('edukard_class_links').select('class_id').eq('room_id', roomId),
      supabase.from('edukard_room_question_banks').select('bank_id').eq('room_id', roomId),
    ]);

    const linkedIds = new Set<string>((rcRes.data || []).map((x: any) => x.collection_id));
    setLinkedCollectionIds(linkedIds);

    const linkedBankIds = new Set<string>((rqbRes.data || []).map((x: any) => x.bank_id));
    setLinkedQuestionBankIds(linkedBankIds);
    if (linkedBankIds.size > 0) {
      const { data: activeBanks } = await supabase
        .from('edukard_question_banks')
        .select('*')
        .in('id', Array.from(linkedBankIds))
        .order('title', { ascending: true });
      setRoomActiveQuestionBanks((activeBanks || []) as EdukardQuestionBank[]);
    } else {
      setRoomActiveQuestionBanks([]);
    }
    const privCards = (privRes.data || []) as EdukardCard[];
    setRoomPrivilegeCards(privCards);
    setWallets((walletsRes.data || []) as EdukardWallet[]);
    setRedemptions((redRes.data || []) as EdukardRedemption[]);
    setCollaborators(collabRes.data || []);
    const invList = (invRes.data || []) as any[];
    setRoomInventory(invList);
    const linkedClassIdSet = new Set<string>((classLinksRes.data || []).map((x: any) => String(x.class_id)));
    setRoomLinkedClassIds(linkedClassIdSet);

    // Cargar también el alumnado de las clases vinculadas de Magrana Control
    // para que aparezcan en la sala incluso antes de entrar por primera vez a Edukard.
    const linkedClassIdArr = Array.from(linkedClassIdSet);
    if (linkedClassIdArr.length > 0) {
      const { data: rosterRows } = await supabase
        .from('app_data')
        .select('id, payload')
        .eq('collection_name', 'students')
        .in('payload->>class_id', linkedClassIdArr);

      const mappedRoster: ControlStudentRosterRow[] = (rosterRows || []).map((r: any) => {
        const p = r.payload || {};
        return {
          id: String(r.id),
          classId: String(p.class_id || p.classId || ''),
          firstName: String(p.firstName || p.first_name || ''),
          lastName: String(p.lastName || p.last_name || ''),
          userAuthId: p.user_auth_id || p.userAuthId || null,
        };
      });
      setControlRoster(mappedRoster);
    } else {
      setControlRoster([]);
    }

    let sCardsList: EdukardCard[] = [];
    if (linkedIds.size > 0) {
      const idArr = Array.from(linkedIds);
      const [{ data: sCards }, { data: activeCols }] = await Promise.all([
        supabase
          .from('edukard_cards')
          .select('*')
          .in('collection_id', idArr)
          .eq('kind', 'study')
          .order('title', { ascending: true }),
        supabase
          .from('edukard_collections')
          .select('*')
          .in('id', idArr)
          .order('title', { ascending: true }),
      ]);
      sCardsList = (sCards || []) as EdukardCard[];
      setRoomStudyCards(sCardsList);
      setRoomActiveCollections((activeCols || []) as EdukardCollection[]);
    } else {
      setRoomStudyCards([]);
      setRoomActiveCollections([]);
    }

    // Cargar metadatos de cartas que estén en inventarios de alumnos pero pertenezcan a colecciones desactivadas
    const knownCardIds = new Set<string>([...privCards.map((c) => c.id), ...sCardsList.map((c) => c.id)]);
    const missingCardIds = Array.from(
      new Set<string>(invList.filter((i) => i.quantity > 0 && !knownCardIds.has(i.card_id)).map((i) => i.card_id))
    );
    if (missingCardIds.length > 0) {
      const { data: extraCards } = await supabase.from('edukard_cards').select('*').in('id', missingCardIds);
      setExtraInventoryCards((extraCards || []) as EdukardCard[]);
    } else {
      setExtraInventoryCards([]);
    }
  }, []);

  useEffect(() => {
    if (selectedRoomId) loadRoomDetail(selectedRoomId);
  }, [selectedRoomId, loadRoomDetail]);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || null;
  const mergedWallets: MergedRoomStudent[] = useMemo(() => {
    const classNameById = new Map(controlClasses.map((c) => [c.id, c.name]));
    const enrichedRoster = controlRoster.map((r) => ({
      ...r,
      className: classNameById.get(r.classId) || r.className,
    }));
    return mergeWalletsWithControlRoster(
      selectedRoomId || '',
      wallets,
      enrichedRoster,
      selectedRoom?.starting_coins ?? 0
    );
  }, [selectedRoomId, wallets, controlRoster, controlClasses, selectedRoom?.starting_coins]);
  const pendingValidationsCount = redemptions.filter((r) => r.status === 'pending').length;
  const totalPendingRedemptions = Object.values(roomSummaries).reduce(
    (acc, s) => acc + (s?.pendingRedemptions || 0),
    0
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    setCalcColsOverride(false);
  }, [selectedRoomId]);

  useEffect(() => {
    if (!calcColsOverride && roomActiveCollections.length > 0) {
      setCalcCollections(roomActiveCollections.length);
    }
  }, [calcColsOverride, roomActiveCollections.length]);

  useEffect(() => {
    if (!selectedRoom) return;
    setEditRoomTitle(selectedRoom.title);
    setEditRoomSubject(selectedRoom.subject || '');
    setEditRoomPackCost(selectedRoom.pack_cost);
    setEditRoomStartCoins(selectedRoom.starting_coins);
    setEditRoomRequireFlash(selectedRoom.require_flash_on_play);
    setDraftRewards({
      actimagen: selectedRoom.reward_rules?.actimagen ?? 20,
      examenes: selectedRoom.reward_rules?.examenes ?? 25,
      colab: selectedRoom.reward_rules?.colab ?? 20,
      control_positive: selectedRoom.reward_rules?.control_positive ?? 10,
    });
  }, [selectedRoom]);

  const formatPrivilegeRequirement = (card: Pick<EdukardCard, 'requirement_type' | 'requirement_count' | 'requirement_rarity' | 'requirement_card_id' | 'requirement_rarities' | 'scope_label' | 'coin_cost'>): string => {
    const coinCost = Math.max(0, Number(card.coin_cost) || 0);
    const withCoins = (base: string, isNone = false) => {
      if (coinCost <= 0) return base;
      return isNone
        ? t('teacher.req.costOnly', { cost: coinCost })
        : t('teacher.req.withCoins', { base, cost: coinCost });
    };

    if (card.requirement_type === 'none') return withCoins(t('teacher.req.onlyCard'), true);
    if (card.requirement_type === 'rarity_mix' && card.requirement_rarities) {
      const parts = (['common', 'rare', 'epic', 'legendary'] as CardRarity[])
        .map((r) => {
          const n = Math.max(0, Number(card.requirement_rarities?.[r]) || 0);
          if (n <= 0) return null;
          return `${n} ${t(getRarityLabelKey(r, n > 1))}`;
        })
        .filter(Boolean);
      if (parts.length === 0) return withCoins(t('teacher.req.onlyCard'), true);
      return withCoins(t('teacher.req.sacrificeMix', { parts: parts.join(' + ') }));
    }
    if (card.requirement_type === 'collection_count') {
      return withCoins(
        card.requirement_count === 1
          ? t('teacher.req.sacrificeCountOne')
          : t('teacher.req.sacrificeCountMany', { count: card.requirement_count })
      );
    }
    if (card.requirement_type === 'rarity_count') {
      const rLabel = t(getRarityLabelKey(card.requirement_rarity || 'rare', card.requirement_count > 1)).toLowerCase();
      return withCoins(t('teacher.req.sacrificeRarity', { count: card.requirement_count, rarity: rLabel }));
    }
    if (card.requirement_type === 'specific_card_copies') {
      const target = roomStudyCards.find((sc) => sc.id === card.requirement_card_id);
      return withCoins(
        t('teacher.req.specificCard', {
          count: card.requirement_count,
          title: target?.title || t('teacher.req.specificCardFallback'),
        })
      );
    }
    if (card.requirement_type === 'same_card_copies') {
      return withCoins(t('teacher.req.sameCardCopies', { count: card.requirement_count }));
    }
    return withCoins(t('teacher.req.onlyCard'), true);
  };

  const handleToggleQuestionBankInRoom = async (bankId: string) => {
    if (!selectedRoomId) return;
    if (linkedQuestionBankIds.has(bankId)) {
      await supabase
        .from('edukard_room_question_banks')
        .delete()
        .eq('room_id', selectedRoomId)
        .eq('bank_id', bankId);
    } else {
      const { error } = await supabase
        .from('edukard_room_question_banks')
        .insert({ room_id: selectedRoomId, bank_id: bankId });
      if (error) {
        alert(error.message || t('teacher.alert.linkBankError'));
        return;
      }
    }
    await loadRoomDetail(selectedRoomId);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !newRoomTitle.trim()) return;
    const code = generateRoomCode();
    const { data: created, error } = await supabase
      .from('edukard_rooms')
      .insert({
        teacher_id: user.id,
        code,
        title: newRoomTitle.trim(),
        subject: newRoomSubject.trim(),
        pack_cost: newRoomPackCost,
        starting_coins: newRoomStartCoins,
      })
      .select()
      .single();

    if (error || !created) {
      alert(error?.message || t('teacher.alert.createRoomError'));
      return;
    }

    // Sembrar las cartas de privilegio por defecto en esta sala (incluye rarity_mix v6 y coin_cost v8)
    const privRows = DEFAULT_PRIVILEGE_CARDS.map((p) => ({
      teacher_id: user.id,
      room_id: created.id,
      kind: 'privilege',
      title: p.title,
      summary: p.summary,
      rarity: p.rarity,
      icon: p.icon,
      color: p.color,
      requirement_type: p.requirement_type,
      requirement_rarity: p.requirement_rarity,
      requirement_count: p.requirement_count,
      requirement_rarities: p.requirement_rarities ?? null,
      coin_cost: p.coin_cost ?? 0,
      consume_requirements: p.consume_requirements,
      requires_teacher_validation: p.requires_teacher_validation,
      effect_type: p.effect_type,
      effect_coins: p.effect_coins,
      is_active: true,
    }));
    const { error: privErr } = await supabase.from('edukard_cards').insert(privRows);
    if (privErr && /coin_cost|requirement_rarities|effect_type|effect_coins|column/i.test(privErr.message || '')) {
      const { error: privErr2 } = await supabase.from('edukard_cards').insert(
        privRows.map(({ coin_cost: _cc, ...rest }) => rest)
      );
      if (privErr2) {
        await supabase.from('edukard_cards').insert(
          privRows.map(({ coin_cost: _cc, requirement_rarities: _rr, effect_type: _et, effect_coins: _ec, ...rest }) => ({
            ...rest,
            requirement_type: rest.requirement_type === 'rarity_mix' ? 'collection_count' : rest.requirement_type,
          }))
        );
      }
    }

    setNewRoomTitle('');
    setNewRoomSubject('');
    setNewRoomPackCost(30);
    setNewRoomStartCoins(60);
    localStorage.removeItem('edukard_draft_new_room_v1');
    setShowNewRoomForm(false);
    setSelectedRoomId(created.id);
    await loadBase();
    await loadRoomDetail(created.id);
  };

  const handleUpdateRoom = async (roomId: string, patch: Partial<EdukardRoom>) => {
    await supabase.from('edukard_rooms').update(patch).eq('id', roomId);
    await loadBase();
  };

  const handleDeleteRoom = async (room: EdukardRoom) => {
    if (room.teacher_id !== user?.id) {
      alert(t('teacher.alert.onlyCreatorDelete'));
      return;
    }
    if (!window.confirm(t('teacher.confirm.deleteRoom', { title: room.title }))) {
      return;
    }
    await supabase.from('edukard_rooms').delete().eq('id', room.id);
    setSelectedRoomId(null);
    await loadBase();
  };

  const handleToggleClassLink = async (classId: string) => {
    if (!selectedRoomId || !user?.id) return;
    if (roomLinkedClassIds.has(classId)) {
      await supabase.from('edukard_class_links').delete().eq('class_id', classId).eq('room_id', selectedRoomId);
      await supabase.from('edukard_rooms').update({ magrana_class_id: null }).eq('id', selectedRoomId).eq('magrana_class_id', classId);
    } else {
      const { error } = await supabase.rpc('edukard_link_class_by_id', {
        p_class_id: classId,
        p_room_id: selectedRoomId,
      });
      if (error) {
        // Fallback si SQL v4 aún no está ejecutado
        await supabase
          .from('edukard_class_links')
          .upsert({ class_id: classId, room_id: selectedRoomId, teacher_id: user.id }, { onConflict: 'class_id' });
      }
    }
    await loadRoomDetail(selectedRoomId);
  };

  const handleToggleCollectionInRoom = async (collectionId: string) => {
    if (!selectedRoomId) return;
    if (linkedCollectionIds.has(collectionId)) {
      await supabase
        .from('edukard_room_collections')
        .delete()
        .eq('room_id', selectedRoomId)
        .eq('collection_id', collectionId);
    } else {
      await supabase
        .from('edukard_room_collections')
        .insert({ room_id: selectedRoomId, collection_id: collectionId });
    }
    await loadRoomDetail(selectedRoomId);
  };

  const handleUpdatePrivilegeCard = async (cardId: string, patch: Partial<EdukardCard>) => {
    const { error } = await supabase.from('edukard_cards').update(patch).eq('id', cardId);
    if (error && /coin_cost|column/i.test(error.message || '')) {
      const { coin_cost: _cc, ...fallbackPatch } = patch;
      await supabase.from('edukard_cards').update(fallbackPatch).eq('id', cardId);
      if ((patch.coin_cost || 0) > 0) {
        alert(t('teacher.alert.coinCostSqlV8'));
      }
    }
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const handleAddPrivilegeFromTemplate = async (tpl: DefaultPrivilegeCardTemplate) => {
    if (!selectedRoomId || !user?.id) return;
    const row = {
      teacher_id: user.id,
      room_id: selectedRoomId,
      kind: 'privilege',
      title: tpl.title,
      summary: tpl.summary,
      rarity: tpl.rarity,
      icon: tpl.icon,
      color: tpl.color,
      requirement_type: tpl.requirement_type,
      requirement_rarity: tpl.requirement_rarity,
      requirement_count: tpl.requirement_count,
      requirement_rarities: tpl.requirement_rarities ?? null,
      coin_cost: tpl.coin_cost ?? 0,
      consume_requirements: tpl.consume_requirements,
      requires_teacher_validation: tpl.requires_teacher_validation,
      effect_type: tpl.effect_type,
      effect_coins: tpl.effect_coins,
      is_active: true,
    };
    const { error } = await supabase.from('edukard_cards').insert(row);
    if (error && /coin_cost|requirement_rarities|effect_type|effect_coins|column/i.test(error.message || '')) {
      const { coin_cost: _cc, ...rowNoCoin } = row;
      const { error: err2 } = await supabase.from('edukard_cards').insert(rowNoCoin);
      if (err2) {
        const { requirement_rarities: _rr, effect_type: _et, effect_coins: _ec, ...fallbackRow } = rowNoCoin;
        await supabase.from('edukard_cards').insert({
          ...fallbackRow,
          requirement_type: fallbackRow.requirement_type === 'rarity_mix' ? 'collection_count' : fallbackRow.requirement_type,
        });
      }
    }
    await loadRoomDetail(selectedRoomId);
  };

  const handleCreateCustomPrivilege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || !user?.id || !newPrivTitle.trim()) return;
    const colorByRarity: Record<CardRarity, string> = {
      common: '#64748b',
      rare: '#0284c7',
      epic: '#9333ea',
      legendary: '#d97706',
    };
    const scopedCol = newPrivScopeColId
      ? roomActiveCollections.find((c) => c.id === newPrivScopeColId)
      : null;
    const isCoins = newPrivEffectType === 'coins' && newPrivEffectCoins > 0;
    const mixTotal =
      newPrivReqType === 'rarity_mix'
        ? (['common', 'rare', 'epic', 'legendary'] as CardRarity[]).reduce(
            (s, r) => s + Math.max(0, Number(newPrivReqMix[r]) || 0),
            0
          )
        : 0;
    const effectiveReqType: RequirementType =
      newPrivReqType === 'rarity_mix'
        ? mixTotal > 0
          ? 'rarity_mix'
          : 'none'
        : newPrivReqType === 'collection_count' && newPrivReqCount <= 0
        ? 'none'
        : newPrivReqType;

    const row = {
      teacher_id: user.id,
      room_id: selectedRoomId,
      kind: 'privilege',
      title: newPrivTitle.trim(),
      summary:
        newPrivSummary.trim() ||
        (isCoins
          ? t('teacher.defaultSummaryCoins', { coins: newPrivEffectCoins })
          : t('teacher.defaultSummaryManual')),
      rarity: newPrivRarity,
      icon: newPrivIcon.trim() || (isCoins ? '🪙' : '⭐'),
      image_url: newPrivImageUrl.trim() || null,
      color: colorByRarity[newPrivRarity],
      requirement_type: effectiveReqType,
      requirement_rarity: effectiveReqType === 'rarity_count' ? newPrivReqRarity : null,
      requirement_card_id:
        effectiveReqType === 'specific_card_copies' ? newPrivReqCardId || null : null,
      requirement_count:
        effectiveReqType === 'rarity_mix'
          ? mixTotal
          : effectiveReqType === 'none'
          ? 0
          : Math.max(1, newPrivReqCount),
      requirement_rarities: effectiveReqType === 'rarity_mix' ? newPrivReqMix : null,
      coin_cost: Math.max(0, Number(newPrivCoinCost) || 0),
      consume_requirements: true,
      requires_teacher_validation: !isCoins,
      scope_collection_id: scopedCol ? scopedCol.id : null,
      scope_label: scopedCol ? (scopedCol.subject || scopedCol.title) : null,
      effect_type: isCoins ? 'coins' : 'manual',
      effect_coins: isCoins ? Math.max(1, newPrivEffectCoins) : 0,
      is_active: true,
    };
    const { error } = await supabase.from('edukard_cards').insert(row);
    if (error && /coin_cost|scope_collection_id|effect_type|requirement_rarities|image_url|column/i.test(error.message || '')) {
      const { coin_cost: _cc, ...rowNoCoin } = row;
      const { error: err2 } = await supabase.from('edukard_cards').insert(rowNoCoin);
      if (err2) {
        const {
          scope_collection_id: _s,
          scope_label: _sl,
          effect_type: _et,
          effect_coins: _ec,
          requirement_rarities: _rr,
          image_url: _iu,
          ...fallbackRow
        } = rowNoCoin;
        await supabase.from('edukard_cards').insert(fallbackRow);
      }
    }
    setNewPrivTitle('');
    setNewPrivSummary('');
    setNewPrivIcon('⭐');
    setNewPrivImageUrl('');
    setNewPrivRarity('rare');
    setNewPrivReqType('rarity_mix');
    setNewPrivReqCount(3);
    setNewPrivReqRarity('rare');
    setNewPrivReqCardId('');
    setNewPrivCoinCost(0);
    setNewPrivReqMix({ common: 2, rare: 1, epic: 0, legendary: 0 });
    setNewPrivScopeColId('');
    setNewPrivEffectType('manual');
    setNewPrivEffectCoins(20);
    setShowNewPrivilegeForm(false);
    await loadRoomDetail(selectedRoomId);
  };

  const handleDeletePrivilegeCard = async (cardId: string) => {
    if (!window.confirm(t('teacher.confirm.deletePrivilege'))) return;
    await supabase.from('edukard_cards').delete().eq('id', cardId);
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const handleApplyBalancedPrivilegeDeck = async () => {
    if (!selectedRoomId || !user?.id) return;
    const ok = window.confirm(t('teacher.confirm.updateDeckV8'));
    if (!ok) return;

    const legacyRetiredTitles = new Set([
      'elegir sitio hoy',
      'elegir pareja o grupo',
    ]);

    // 1. Retirar o desactivar cartas antiguas disruptivas sin romper inventarios existentes
    for (const existing of roomPrivilegeCards) {
      if (legacyRetiredTitles.has(existing.title.trim().toLowerCase())) {
        const hasOwnedCopies = roomInventory.some(
          (inv) => inv.card_id === existing.id && (inv.quantity > 0 || inv.ever_owned)
        );
        const hasRedemptions = redemptions.some((r) => r.card_id === existing.id);
        if (!hasOwnedCopies && !hasRedemptions) {
          await supabase.from('edukard_cards').delete().eq('id', existing.id);
        } else {
          await supabase.from('edukard_cards').update({ is_active: false }).eq('id', existing.id);
        }
      }
    }

    // 2. Actualizar cartas base existentes o insertar las nuevas del mazo v8
    for (const tpl of DEFAULT_PRIVILEGE_CARDS) {
      const existing = roomPrivilegeCards.find(
        (c) => c.title.trim().toLowerCase() === tpl.title.trim().toLowerCase()
      );
      if (existing) {
        await handleUpdatePrivilegeCard(existing.id, {
          summary: tpl.summary,
          rarity: tpl.rarity,
          icon: tpl.icon,
          color: tpl.color,
          requirement_type: tpl.requirement_type,
          requirement_rarity: tpl.requirement_rarity,
          requirement_count: tpl.requirement_count,
          requirement_rarities: tpl.requirement_rarities ?? null,
          coin_cost: tpl.coin_cost ?? 0,
          consume_requirements: tpl.consume_requirements,
          requires_teacher_validation: tpl.requires_teacher_validation,
          effect_type: tpl.effect_type,
          effect_coins: tpl.effect_coins,
          is_active: true,
        });
      } else {
        await handleAddPrivilegeFromTemplate(tpl);
      }
    }

    await loadRoomDetail(selectedRoomId);
    showToast(t('teacher.toast.deckUpdated'));
  };

  const handleResolveRedemption = async (
    redemptionId: string,
    status: 'approved' | 'rejected',
    teacherNote?: string
  ) => {
    const cleanNote = teacherNote?.trim() || null;
    const { error } = await supabase.rpc('edukard_resolve_redemption', {
      p_redemption_id: redemptionId,
      p_status: status,
      p_teacher_note: cleanNote,
    });
    if (error) {
      // Fallback si SQL v4 aún no está ejecutado
      await supabase
        .from('edukard_redemptions')
        .update({
          status,
          ...(cleanNote ? { teacher_note: cleanNote } : {}),
          resolved_at: new Date().toISOString(),
        })
        .eq('id', redemptionId);
    }
    setRedemptionNotes((prev) => {
      const next = { ...prev };
      delete next[redemptionId];
      return next;
    });
    showToast(status === 'approved' ? t('teacher.toast.redemptionApproved') : t('teacher.toast.redemptionRejected'));
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const ensureWalletExists = async (
    roomId: string,
    student: { student_key: string; student_name: string; magrana_student_id: string | null; isPendingJoin?: boolean }
  ) => {
    if (!student.isPendingJoin) return;
    await supabase.rpc('edukard_ensure_wallet', {
      p_room_id: roomId,
      p_student_key: student.student_key,
      p_student_name: student.student_name,
      p_magrana_student_id: student.magrana_student_id,
    });
  };

  const adjustSingleCardRaw = async (roomId: string, studentKey: string, cardId: string, delta: number) => {
    const { data, error } = await supabase.rpc('edukard_teacher_adjust_card', {
      p_room_id: roomId,
      p_student_key: studentKey,
      p_card_id: cardId,
      p_delta: delta,
    });
    if (error || (data && data.ok === false)) {
      const { data: existing } = await supabase
        .from('edukard_inventory')
        .select('id, quantity')
        .eq('room_id', roomId)
        .eq('student_key', studentKey)
        .eq('card_id', cardId)
        .maybeSingle();

      if (existing) {
        const nextQty = Math.max(0, (Number(existing.quantity) || 0) + delta);
        await supabase
          .from('edukard_inventory')
          .update({ quantity: nextQty, ever_owned: true, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else if (delta > 0) {
        await supabase.from('edukard_inventory').insert({
          room_id: roomId,
          student_key: studentKey,
          card_id: cardId,
          quantity: delta,
          ever_owned: true,
        });
      }
    }
  };

  const handleGiveBonusCoins = async (wallet: EdukardWallet & { isPendingJoin?: boolean }, amount: number) => {
    if (!selectedRoomId) return;
    await ensureWalletExists(selectedRoomId, wallet);
    await supabase.rpc('edukard_award_coins', {
      p_room_id: selectedRoomId,
      p_student_key: wallet.student_key,
      p_student_name: wallet.student_name,
      p_amount: amount,
      p_source: 'teacher_bonus',
      p_note: 'Recompensa manual del docente',
    });
    await loadRoomDetail(selectedRoomId);
  };

  const handleAdjustStudentCard = async (studentKey: string, cardId: string, delta: number) => {
    if (!selectedRoomId || !cardId) return;
    const busyKey = `${studentKey}_${cardId}`;
    setAdjustingCard(busyKey);
    try {
      const target = mergedWallets.find((w) => w.student_key === studentKey);
      if (target) {
        await ensureWalletExists(selectedRoomId, target);
      }
      await adjustSingleCardRaw(selectedRoomId, studentKey, cardId, delta);
      await loadRoomDetail(selectedRoomId);
      showToast(delta > 0 ? t('teacher.toast.cardAdded') : t('teacher.toast.cardRemoved'));
    } finally {
      setAdjustingCard(null);
    }
  };

  const handleBulkGiveCoins = async (targets: MergedRoomStudent[], amount: number) => {
    if (!selectedRoomId || targets.length === 0 || !amount) return;
    setBulkBusy(true);
    try {
      for (const st of targets) {
        await ensureWalletExists(selectedRoomId, st);
        await supabase.rpc('edukard_award_coins', {
          p_room_id: selectedRoomId,
          p_student_key: st.student_key,
          p_student_name: st.student_name,
          p_amount: amount,
          p_source: 'teacher_bonus',
          p_note: 'Acción masiva del docente',
        });
      }
      await loadRoomDetail(selectedRoomId);
      showToast(
        amount > 0
          ? `+${amount} 🪙 enviados a ${targets.length} alumno${targets.length === 1 ? '' : 's'}`
          : `${amount} 🪙 aplicados a ${targets.length} alumno${targets.length === 1 ? '' : 's'}`
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkGiveCard = async (
    targets: MergedRoomStudent[],
    cardId: string,
    delta: number
  ) => {
    if (!selectedRoomId || targets.length === 0 || !cardId || delta === 0) return;
    setBulkBusy(true);
    try {
      for (const st of targets) {
        if (delta > 0) {
          await ensureWalletExists(selectedRoomId, st);
        }
        await adjustSingleCardRaw(selectedRoomId, st.student_key, cardId, delta);
      }
      await loadRoomDetail(selectedRoomId);
      const absQty = Math.abs(delta);
      showToast(
        delta > 0
          ? `+${absQty} carta${absQty === 1 ? '' : 's'} entregada${absQty === 1 ? '' : 's'} a ${targets.length} alumno${targets.length === 1 ? '' : 's'}`
          : `−${absQty} carta${absQty === 1 ? '' : 's'} retirada${absQty === 1 ? '' : 's'} a ${targets.length} alumno${targets.length === 1 ? '' : 's'}`
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkGiveRandomCards = async (
    targets: MergedRoomStudent[],
    countPerStudent: number
  ) => {
    const pool = [...roomPrivilegeCards, ...roomStudyCards];
    if (!selectedRoomId || targets.length === 0 || pool.length === 0 || countPerStudent <= 0) return;
    setBulkBusy(true);
    try {
      for (const st of targets) {
        await ensureWalletExists(selectedRoomId, st);
        const countsByCard = new Map<string, number>();
        for (let i = 0; i < countPerStudent; i++) {
          const picked = pool[Math.floor(Math.random() * pool.length)];
          countsByCard.set(picked.id, (countsByCard.get(picked.id) || 0) + 1);
        }
        for (const [cid, qty] of countsByCard.entries()) {
          await adjustSingleCardRaw(selectedRoomId, st.student_key, cid, qty);
        }
      }
      await loadRoomDetail(selectedRoomId);
      showToast(
        `${countPerStudent} carta${countPerStudent === 1 ? '' : 's'} aleatoria${countPerStudent === 1 ? '' : 's'} repartida${countPerStudent === 1 ? '' : 's'} a ${targets.length} alumno${targets.length === 1 ? '' : 's'}`
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    if (!window.confirm(t('teacher.confirm.deleteCollection'))) return;
    await supabase.from('edukard_collections').delete().eq('id', colId);
    await loadBase();
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const loadCommunityCollections = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('edukard_collections')
        .select('*')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(80);
      setCommunityCollections((data || []) as EdukardCollection[]);
    } catch {
      setCommunityCollections([]);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'explore') {
      loadCommunityCollections();
    }
  }, [activeTab, loadCommunityCollections]);

  const handleToggleCollectionPublic = async (col: EdukardCollection) => {
    const nextPublic = !col.is_public;
    await supabase
      .from('edukard_collections')
      .update({ is_public: nextPublic })
      .eq('id', col.id);
    setCollections((prev) =>
      prev.map((c) => (c.id === col.id ? { ...c, is_public: nextPublic } : c))
    );
  };

  const handleSaveCollectionTags = async (colId: string) => {
    const parsedTags = Array.from(
      new Set(
        editingTagsValue
          .split(/[\s,;]+/)
          .map((t) => t.trim().replace(/^#+/, '').toLowerCase())
          .filter(Boolean)
      )
    );
    await supabase
      .from('edukard_collections')
      .update({ tags: parsedTags })
      .eq('id', colId);
    setCollections((prev) =>
      prev.map((c) => (c.id === colId ? { ...c, tags: parsedTags } : c))
    );
    setEditingTagsColId(null);
  };

  const handleCloneCommunityCollection = async (col: EdukardCollection) => {
    setCloningId(col.id);
    setCloneNotice(null);
    try {
      const { data, error } = await supabase.rpc('edukard_clone_collection', {
        p_source_collection_id: col.id,
        p_author_name: user?.name || 'Docente',
      });
      if (error || !data?.ok) {
        setCloneNotice(`⚠️ ${data?.error || error?.message || t('teacher.clone.error')}`);
      } else {
        setCloneNotice(t('teacher.clone.success', { title: col.title, count: data.cards_copied || 0 }));
        await loadBase();
        await loadCommunityCollections();
      }
    } finally {
      setCloningId(null);
    }
  };

  const handleInviteCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || !inviteCodeInput.trim()) return;
    setInviting(true);
    setInviteStatusMsg(null);
    try {
      const { error } = await supabase.rpc('edukard_invite_collaborator', {
        p_room_id: selectedRoomId,
        p_target_user_code: inviteCodeInput.trim().toUpperCase(),
        p_owner_name: user?.name || 'Docente',
      });
      if (error) {
        setInviteStatusMsg(`⚠️ ${error.message}`);
        return;
      }
      setInviteCodeInput('');
      setInviteStatusMsg(t('teacher.invite.success'));
      await loadRoomDetail(selectedRoomId);
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveCollaborator = async (collabId: string) => {
    await supabase.from('edukard_room_collaborators').delete().eq('id', collabId);
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const copyMyUserCode = async () => {
    if (!myUserCode) return;
    await navigator.clipboard.writeText(myUserCode);
    setCopiedUserCode(true);
    setTimeout(() => setCopiedUserCode(false), 2000);
  };

  const currentTabName =
    activeTab === 'rooms'
      ? t('teacher.tabRooms')
      : activeTab === 'collections'
      ? t('teacher.tabCollectionsShort')
      : activeTab === 'questions'
      ? t('teacher.tabQuestionsShort')
      : t('teacher.tabExplore');

  return (
    <div className="flex flex-col md:flex-row h-screen max-h-screen overflow-hidden bg-[#FFF1F2] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors duration-300 relative z-0">
      {/* Mobile Top Header (< md) */}
      <header className="md:hidden sticky top-0 z-40 bg-[#1E293B] text-white border-b border-slate-700/80 px-4 py-3 flex items-center justify-between shadow-lg shrink-0">
        <div
          onClick={() => setActiveTab('rooms')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <img src="/logo_new.jpg" alt="Magrana Logo" className="w-9 h-9 object-contain rounded-lg shadow" />
          <div>
            <span className="font-bold text-base text-white tracking-tight leading-none block">Magrana</span>
            <span className="text-[10px] text-amber-400 font-black tracking-widest uppercase">EDUKARD</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSelector compact align="right" />
          <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-lg">
            {currentTabName}
          </span>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-200 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
            aria-label={t('teacher.openMenuAria')}
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {isMobileMenuOpen && (
        <div
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm md:hidden animate-fade-in"
        />
      )}

      {/* Left Sidebar (Mobile Drawer + Desktop Static Sidebar — idéntica al resto de apps de Magrana) */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-72 md:w-64 bg-[#1E293B] text-white border-r border-slate-700/80 p-4 flex flex-col gap-6 overflow-hidden shadow-2xl transition-transform duration-300 ease-in-out shrink-0
          md:static md:translate-x-0 md:h-full md:shrink-0
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />

        {/* Logo */}
        <div className="flex items-center justify-between px-2 z-10 shrink-0">
          <div
            onClick={() => {
              setActiveTab('rooms');
              setIsMobileMenuOpen(false);
            }}
            className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity"
            title={t('teacher.goHomeTitle')}
          >
            <img src="/logo_new.jpg" alt="Magrana Logo" className="w-11 h-11 object-contain drop-shadow-md rounded-lg" />
            <div>
              <h1 className="font-bold text-xl leading-tight text-white tracking-tight">Magrana</h1>
              <p className="text-xs text-amber-400 font-bold tracking-wider uppercase">EDUKARD</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white md:hidden transition-colors cursor-pointer"
            aria-label={t('teacher.closeMenuAria')}
          >
            <X size={20} />
          </button>
        </div>

        {/* Acción principal rápida */}
        <div className="z-10 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowAiModal(true);
              setIsMobileMenuOpen(false);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-extrabold transition-all text-xs w-full text-white bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 shadow-lg shadow-amber-600/25 cursor-pointer"
          >
            <Sparkles size={16} />
            <span className="truncate">{t('teacher.createAiCardsBtn')}</span>
          </button>
        </div>

        {/* Navegación principal agrupada: En clase vs Mi Biblioteca */}
        <nav className="flex-1 flex flex-col gap-5 z-10 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {t('teacher.sectionInClass')}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('rooms');
                setSelectedRoomId(null);
                setIsMobileMenuOpen(false);
              }}
              className={`flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition-all text-sm w-full text-left cursor-pointer ${
                activeTab === 'rooms'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Layers size={19} className={activeTab === 'rooms' ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
                <span className="truncate">{t('teacher.tabRooms')}</span>
              </div>
              {totalPendingRedemptions > 0 ? (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shrink-0"
                  title={t('teacher.pendingTooltip', { count: totalPendingRedemptions })}
                >
                  {t('teacher.pendingShort', { count: totalPendingRedemptions })}
                </span>
              ) : (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                    activeTab === 'rooms' ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {rooms.length}
                </span>
              )}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {t('teacher.sectionLibrary')}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('collections');
                setIsMobileMenuOpen(false);
              }}
              className={`flex items-center justify-between px-4 py-2.5 rounded-2xl font-bold transition-all text-sm w-full text-left cursor-pointer ${
                activeTab === 'collections'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <BookOpen size={18} className={activeTab === 'collections' ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
                <span className="truncate">{t('teacher.tabCollections')}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                  activeTab === 'collections' ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-200'
                }`}
              >
                {collections.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('questions');
                setIsMobileMenuOpen(false);
              }}
              className={`flex items-center justify-between px-4 py-2.5 rounded-2xl font-bold transition-all text-sm w-full text-left cursor-pointer ${
                activeTab === 'questions'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <HelpCircle size={18} className={activeTab === 'questions' ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
                <span className="truncate">{t('teacher.tabQuestions')}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                  activeTab === 'questions' ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-200'
                }`}
              >
                {questionBanks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('explore');
                setIsMobileMenuOpen(false);
              }}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl font-bold transition-all text-sm w-full text-left cursor-pointer ${
                activeTab === 'explore'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Globe size={18} className={activeTab === 'explore' ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
              <span className="truncate">{t('teacher.tabExplore')}</span>
            </button>
          </div>
        </nav>

        {/* Sección inferior estandarizada */}
        <div className="mt-auto flex flex-col gap-2.5 z-10 border-t border-slate-700/80 pt-4 shrink-0">
          <div className="flex items-center justify-between px-1">
            <LanguageSelector align="left" />
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex-1 flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/5 border border-slate-700/80 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-xs font-black text-white shrink-0">
                {(user?.name || 'D').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{user?.name || t('teacher.roleFallback')}</div>
                <div className="text-[10px] text-slate-400 truncate">{t('teacher.panelLabel')}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title={t('teacher.logoutTitle')}
              className="p-3 rounded-2xl border bg-white/5 hover:bg-rose-500/20 border-slate-600/80 text-slate-300 hover:text-rose-300 transition-all cursor-pointer shrink-0"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 relative min-w-0 overflow-y-auto h-full space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                {t('teacher.loading')}
              </p>
            </div>
          </div>
        ) : activeTab === 'questions' ? (
          <QuestionBankManager
            teacherId={user?.id || ''}
            banks={questionBanks}
            questionCounts={questionBankCounts}
            onBanksChanged={loadBase}
          />
        ) : activeTab === 'collections' ? (
          /* ── TAB COLECCIONES DE TEMARIO ── */
          <EdukardCollectionsTab
            collections={collections}
            collectionCardCounts={collectionCardCounts}
            collectionSearch={collectionSearch}
            onCollectionSearchChange={setCollectionSearch}
            editingTagsColId={editingTagsColId}
            editingTagsValue={editingTagsValue}
            onEditingTagsValueChange={setEditingTagsValue}
            onStartEditTags={(colId, initialValue) => {
              setEditingTagsColId(colId);
              setEditingTagsValue(initialValue);
            }}
            onSaveCollectionTags={handleSaveCollectionTags}
            onOpenAiModal={() => setShowAiModal(true)}
            onInspectCollection={(col) => setInspectingCollection({ col, readOnly: false })}
            onToggleCollectionPublic={handleToggleCollectionPublic}
            onDeleteCollection={handleDeleteCollection}
          />
        ) : activeTab === 'explore' ? (
          /* ── TAB EXPLORAR COMUNIDAD ── */
          <EdukardExploreTab
            communityCollections={communityCollections}
            exploreQuery={exploreQuery}
            onExploreQueryChange={setExploreQuery}
            cloneNotice={cloneNotice}
            cloningId={cloningId}
            currentUserId={user?.id}
            onInspectCollection={(col) =>
              setInspectingCollection({ col, readOnly: true, openedAt: Date.now() })
            }
            onCloneCollection={handleCloneCommunityCollection}
          />
        ) : (
          /* ── TAB MIS GAMIFICACIONES ── */
          <div className="max-w-6xl mx-auto space-y-5">
            {!selectedRoom ? (
              <EdukardRoomsListView
                rooms={rooms}
                roomSummaries={roomSummaries}
                sharedRoomIds={sharedRoomIds}
                totalPendingRedemptions={totalPendingRedemptions}
                roomSearch={roomSearch}
                setRoomSearch={setRoomSearch}
                showNewRoomForm={showNewRoomForm}
                setShowNewRoomForm={setShowNewRoomForm}
                newRoomTitle={newRoomTitle}
                setNewRoomTitle={setNewRoomTitle}
                newRoomSubject={newRoomSubject}
                setNewRoomSubject={setNewRoomSubject}
                newRoomPackCost={newRoomPackCost}
                setNewRoomPackCost={setNewRoomPackCost}
                newRoomStartCoins={newRoomStartCoins}
                setNewRoomStartCoins={setNewRoomStartCoins}
                handleCreateRoom={handleCreateRoom}
                onOpenRoom={(roomId, subTab) => {
                  setSelectedRoomId(roomId);
                  setRoomSubTab(subTab);
                }}
              />
            ) : (() => {
              const linkedClassesCount = Math.max(
                roomLinkedClassIds.size,
                selectedRoom.magrana_class_id ? 1 : 0
              );
              const activePrivCount = roomPrivilegeCards.filter((c) => c.is_active).length;
              const needsSetup = linkedCollectionIds.size === 0 || linkedClassesCount === 0;

              return (
                <div className="space-y-4">
                  {/* Botón volver al listado de gamificaciones */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRoomId(null);
                        loadBase();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1B273B] border border-slate-200 dark:border-slate-700 hover:border-amber-500/50 text-slate-700 dark:text-slate-200 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{t('teacher.backToRooms')}</span>
                    </button>
                  </div>

                  {/* Cabecera compacta de 1 línea de la gamificación activa */}
                  <div className="magrana-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                          {selectedRoom.title}
                        </h3>
                        {selectedRoom.subject && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {selectedRoom.subject}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('teacher.roomPackSummary', {
                          cost: selectedRoom.pack_cost,
                          cards: selectedRoom.cards_per_pack,
                        })}{' '}
                        ·{' '}
                        {linkedClassesCount === 1
                          ? t('teacher.roomClassesOne')
                          : t('teacher.roomClassesMany', { count: linkedClassesCount })}{' '}
                        ·{' '}
                        {linkedCollectionIds.size === 1
                          ? t('teacher.roomCollectionsOne')
                          : t('teacher.roomCollectionsMany', { count: linkedCollectionIds.size })}
                        {selectedRoom.require_flash_on_play ? ` · ${t('teacher.roomFlashActive')}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/play/${selectedRoom.code}`}
                        target="_blank"
                        className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                      >
                        <span>{t('teacher.studentViewBtn')}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Checklist guiado de puesta en marcha (se oculta automáticamente cuando está lista) */}
                  {needsSetup && (
                    <div className="rounded-2xl p-4 bg-amber-50/90 dark:bg-amber-950/25 border border-amber-300/60 dark:border-amber-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          {t('teacher.quickSetupTitle')}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-200">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            ✓ {t('teacher.quickSetupStep1')}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              linkedCollectionIds.size > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {linkedCollectionIds.size > 0 ? '✓' : '○'} {t('teacher.quickSetupStep2')}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              linkedClassesCount > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {linkedClassesCount > 0 ? '✓' : '○'} {t('teacher.quickSetupStep3')}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {linkedCollectionIds.size === 0 && (
                          <button
                            type="button"
                            onClick={() => setRoomSubTab('content')}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                          >
                            {t('teacher.quickSetupActivateContent')}
                          </button>
                        )}
                        {linkedClassesCount === 0 && (
                          <button
                            type="button"
                            onClick={() => setRoomSubTab('settings')}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-400/60 text-amber-900 dark:text-amber-300 text-xs font-extrabold cursor-pointer"
                          >
                            {t('teacher.quickSetupLinkClasses')}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 4 Sub-pestañas ordenadas por frecuencia de uso diario */}
                  <div className="flex flex-wrap gap-2">
                    {[
                      {
                        id: 'students',
                        label: t('teacher.subtabStudents'),
                        count: mergedWallets.length,
                        alert: pendingValidationsCount > 0,
                        alertCount: pendingValidationsCount,
                      },
                      { id: 'privileges', label: t('teacher.subtabPrivileges'), count: activePrivCount, alert: false },
                      {
                        id: 'content',
                        label: t('teacher.subtabContent'),
                        count: linkedCollectionIds.size + linkedQuestionBankIds.size,
                        alert: false,
                      },
                      { id: 'settings', label: t('teacher.subtabSettings'), count: null, alert: false },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRoomSubTab(tab.id as any)}
                        className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer border inline-flex items-center gap-2 ${
                          roomSubTab === tab.id
                            ? 'bg-[#1E293B] text-white border-[#1E293B] dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500 shadow-sm'
                            : 'bg-white dark:bg-[#1B273B] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {tab.count !== null && (
                          <span
                            className={`text-[11px] font-black px-1.5 py-0.5 rounded-md ${
                              roomSubTab === tab.id
                                ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {tab.count}
                          </span>
                        )}
                        {tab.alert && (
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                            {t('teacher.pendingShort', { count: tab.alertCount || 0 })}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* SUBTAB CONTENIDO ACTIVO: Colecciones de Temario + Bancos de Preguntas Flash en una sola vista */}
                  {roomSubTab === 'content' && (
                    <EdukardRoomContentTab
                      selectedRoom={selectedRoom}
                      currentUserId={user?.id}
                      collections={collections}
                      collectionCardCounts={collectionCardCounts}
                      linkedCollectionIds={linkedCollectionIds}
                      roomActiveCollections={roomActiveCollections}
                      questionBanks={questionBanks}
                      questionBankCounts={questionBankCounts}
                      linkedQuestionBankIds={linkedQuestionBankIds}
                      roomActiveQuestionBanks={roomActiveQuestionBanks}
                      onOpenAiModal={() => setShowAiModal(true)}
                      onGoToQuestionsTab={() => setActiveTab('questions')}
                      onInspectCollection={(col, readOnly) => setInspectingCollection({ col, readOnly })}
                      onToggleCollectionInRoom={handleToggleCollectionInRoom}
                      onToggleQuestionBankInRoom={handleToggleQuestionBankInRoom}
                    />
                  )}

                  {/* SUBTAB 2: Cartas de Privilegio (tarjetas limpias; requisitos dentro de Editar) */}
                  {roomSubTab === 'privileges' && (
                    <div className="magrana-card rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {t('teacher.privIntroPrefix')} <strong>{t('teacher.privIntroBold1')}</strong>
                          {t('teacher.privIntroMid')} <strong>{t('teacher.privIntroBold2')}</strong>{' '}
                          {t('teacher.privIntroSuffix')}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={handleApplyBalancedPrivilegeDeck}
                            title={t('teacher.privUpdateDeckTitle')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold cursor-pointer"
                          >
                            {t('teacher.privUpdateDeckBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowPrivilegeCatalog((p) => !p);
                              setShowNewPrivilegeForm(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer"
                          >
                            {t('teacher.privGalleryBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowNewPrivilegeForm((p) => !p);
                              setShowPrivilegeCatalog(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{t('teacher.privNewCardBtn')}</span>
                          </button>
                        </div>
                      </div>

                      <EdukardPrivilegeCatalogAndCreate
                        showPrivilegeCatalog={showPrivilegeCatalog}
                        setShowPrivilegeCatalog={setShowPrivilegeCatalog}
                        showNewPrivilegeForm={showNewPrivilegeForm}
                        setShowNewPrivilegeForm={setShowNewPrivilegeForm}
                        roomPrivilegeCards={roomPrivilegeCards}
                        roomActiveCollections={roomActiveCollections}
                        roomStudyCards={roomStudyCards}
                        selectedRoomId={selectedRoom.id}
                        teacherId={user?.id || ''}
                        handleAddPrivilegeFromTemplate={handleAddPrivilegeFromTemplate}
                        handleCreateCustomPrivilege={handleCreateCustomPrivilege}
                        formatPrivilegeRequirement={formatPrivilegeRequirement}
                        newPrivTitle={newPrivTitle}
                        setNewPrivTitle={setNewPrivTitle}
                        newPrivSummary={newPrivSummary}
                        setNewPrivSummary={setNewPrivSummary}
                        newPrivIcon={newPrivIcon}
                        setNewPrivIcon={setNewPrivIcon}
                        newPrivImageUrl={newPrivImageUrl}
                        setNewPrivImageUrl={setNewPrivImageUrl}
                        newPrivRarity={newPrivRarity}
                        setNewPrivRarity={setNewPrivRarity}
                        newPrivReqType={newPrivReqType}
                        setNewPrivReqType={setNewPrivReqType}
                        newPrivReqCount={newPrivReqCount}
                        setNewPrivReqCount={setNewPrivReqCount}
                        newPrivReqRarity={newPrivReqRarity}
                        setNewPrivReqRarity={setNewPrivReqRarity}
                        newPrivReqCardId={newPrivReqCardId}
                        setNewPrivReqCardId={setNewPrivReqCardId}
                        newPrivCoinCost={newPrivCoinCost}
                        setNewPrivCoinCost={setNewPrivCoinCost}
                        newPrivReqMix={newPrivReqMix}
                        setNewPrivReqMix={setNewPrivReqMix}
                        newPrivScopeColId={newPrivScopeColId}
                        setNewPrivScopeColId={setNewPrivScopeColId}
                        newPrivEffectType={newPrivEffectType}
                        setNewPrivEffectType={setNewPrivEffectType}
                        newPrivEffectCoins={newPrivEffectCoins}
                        setNewPrivEffectCoins={setNewPrivEffectCoins}
                      />

                      {/* Grid limpio de cartas de privilegio */}
                      <EdukardPrivilegeCardsList
                        roomPrivilegeCards={roomPrivilegeCards}
                        roomActiveCollections={roomActiveCollections}
                        roomStudyCards={roomStudyCards}
                        selectedRoomTeacherId={selectedRoom.teacher_id}
                        currentUserId={user?.id}
                        formatPrivilegeRequirement={formatPrivilegeRequirement}
                        handleUpdatePrivilegeCard={handleUpdatePrivilegeCard}
                        handleDeletePrivilegeCard={handleDeletePrivilegeCard}
                        setPreviewPrivCard={setPreviewPrivCard}
                        showToast={showToast}
                      />
                    </div>
                  )}

                  {/* SUBTAB 3: Alumnos y Canjes (Validaciones + Control de Alumnos juntos) */}
                  {roomSubTab === 'students' && (
                    <EdukardRoomStudentsTab
                      selectedRoom={selectedRoom}
                      currentUserId={user?.id}
                      redemptions={redemptions}
                      pendingValidationsCount={pendingValidationsCount}
                      validationFilter={validationFilter}
                      setValidationFilter={setValidationFilter}
                      redemptionNotes={redemptionNotes}
                      setRedemptionNotes={setRedemptionNotes}
                      onResolveRedemption={handleResolveRedemption}
                      roomPrivilegeCards={roomPrivilegeCards}
                      roomStudyCards={roomStudyCards}
                      extraInventoryCards={extraInventoryCards}
                      wallets={mergedWallets}
                      roomInventory={roomInventory}
                      selectedStudentKey={selectedStudentKey}
                      setSelectedStudentKey={setSelectedStudentKey}
                      giveCardId={giveCardId}
                      setGiveCardId={setGiveCardId}
                      customCoinDelta={customCoinDelta}
                      setCustomCoinDelta={setCustomCoinDelta}
                      adjustingCard={adjustingCard}
                      bulkBusy={bulkBusy}
                      onGoToSettings={() => setRoomSubTab('settings')}
                      onGiveBonusCoins={handleGiveBonusCoins}
                      onAdjustStudentCard={handleAdjustStudentCard}
                      onBulkGiveCoins={handleBulkGiveCoins}
                      onBulkGiveCard={handleBulkGiveCard}
                      onBulkGiveRandomCards={handleBulkGiveRandomCards}
                      onShowToast={showToast}
                    />
                  )}

                  {/* SUBTAB 4: Ajustes (Calculadora Economía sincronizada con Control, Clases vinculadas, Monedas automáticas, General, Co-editores, Eliminar) */}
                  {roomSubTab === 'settings' && (
                    <EdukardRoomSettingsTab
                      selectedRoom={selectedRoom}
                      currentUserId={user?.id}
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
                      draftRewards={draftRewards}
                      setDraftRewards={setDraftRewards}
                      editRoomTitle={editRoomTitle}
                      setEditRoomTitle={setEditRoomTitle}
                      editRoomSubject={editRoomSubject}
                      setEditRoomSubject={setEditRoomSubject}
                      editRoomPackCost={editRoomPackCost}
                      setEditRoomPackCost={setEditRoomPackCost}
                      editRoomStartCoins={editRoomStartCoins}
                      setEditRoomStartCoins={setEditRoomStartCoins}
                      editRoomRequireFlash={editRoomRequireFlash}
                      setEditRoomRequireFlash={setEditRoomRequireFlash}
                      collaborators={collaborators}
                      myUserCode={myUserCode}
                      copiedUserCode={copiedUserCode}
                      copyMyUserCode={copyMyUserCode}
                      inviteCodeInput={inviteCodeInput}
                      setInviteCodeInput={setInviteCodeInput}
                      inviting={inviting}
                      inviteStatusMsg={inviteStatusMsg}
                      handleInviteCollaborator={handleInviteCollaborator}
                      handleRemoveCollaborator={handleRemoveCollaborator}
                      handleToggleClassLink={handleToggleClassLink}
                      handleUpdateRoom={handleUpdateRoom}
                      handleDeleteRoom={handleDeleteRoom}
                      showToast={showToast}
                    />
                  )}
                </div>
              );
            })()}

            {/* Toast sutil de confirmación */}
            {toastMsg && (
              <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#1E293B] dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-extrabold shadow-lg animate-fade-in">
                ✓ {toastMsg}
              </div>
            )}
          </div>
        )}
      </main>

      {previewPrivCard && (
        <div
          onClick={() => setPreviewPrivCard(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] space-y-3 animate-fade-in"
          >
            <div className="flex items-center justify-between text-white">
              <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                {t('teacher.previewTcgTitle')}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPrivCard(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <CardVisual
              card={previewPrivCard}
              requirementLabel={formatPrivilegeRequirement(previewPrivCard)}
              canPlay={true}
            />
          </div>
        </div>
      )}

      {showAiModal && user?.id && (
        <AiCollectionModal
          teacherId={user.id}
          authorName={user.name}
          onClose={() => setShowAiModal(false)}
          onCreated={() => {
            loadBase();
            if (selectedRoomId) loadRoomDetail(selectedRoomId);
          }}
        />
      )}

      {inspectingCollection && user?.id && (
        <CollectionCardsModal
          collection={inspectingCollection.col}
          teacherId={user.id}
          readOnly={inspectingCollection.readOnly}
          onClose={() => {
            const current = inspectingCollection;
            setInspectingCollection(null);
            if (current?.readOnly && current.col.teacher_id !== user?.id) {
              setExitPromptCol({ col: current.col, openedAt: current.openedAt || Date.now() });
            }
          }}
          onChanged={() => {
            loadBase();
            if (selectedRoomId) loadRoomDetail(selectedRoomId);
          }}
          onCloneClick={async (col) => {
            await handleCloneCommunityCollection(col);
            try {
              await supabase.rpc('record_community_clone_signals', {
                p_source_app: 'edukard',
                p_activity_id: col.id,
                p_author_user_id: col.teacher_id || null,
              });
            } catch {
              // non-fatal
            }
            setInspectingCollection(null);
          }}
          cloning={cloningId === inspectingCollection.col.id}
        />
      )}

      <CommunityPreviewExitModal
        open={Boolean(exitPromptCol)}
        activityTitle={exitPromptCol?.col.title || ''}
        isCloning={Boolean(exitPromptCol && cloningId === exitPromptCol.col.id)}
        isSubmittingFeedback={submittingExitFeedback}
        onConfirmClone={async () => {
          const target = exitPromptCol?.col;
          setExitPromptCol(null);
          if (target) {
            await handleCloneCommunityCollection(target);
            try {
              await supabase.rpc('record_community_clone_signals', {
                p_source_app: 'edukard',
                p_activity_id: target.id,
                p_author_user_id: target.teacher_id || null,
              });
            } catch {
              // non-fatal
            }
          }
        }}
        onSubmitNoClone={async (reason: CommunityExitReason, details?: string) => {
          if (!exitPromptCol) return;
          const { col, openedAt } = exitPromptCol;
          const elapsedSec = Math.max(0, Math.round((Date.now() - openedAt) / 1000));
          setSubmittingExitFeedback(true);
          try {
            await supabase.rpc('submit_community_exit_feedback', {
              p_source_app: 'edukard',
              p_activity_id: col.id,
              p_activity_title: col.title || 'Colección',
              p_author_user_id: col.teacher_id || null,
              p_reason: reason,
              p_edit_url: window.location.origin,
              p_details: details || null,
              p_preview_seconds: elapsedSec,
            });
            await loadCommunityCollections();
          } finally {
            setSubmittingExitFeedback(false);
            setExitPromptCol(null);
          }
        }}
        onSkipExit={() => setExitPromptCol(null)}
        onStay={() => {
          const back = exitPromptCol;
          setExitPromptCol(null);
          if (back) setInspectingCollection({ col: back.col, readOnly: true, openedAt: back.openedAt });
        }}
      />
    </div>
  );
}
