import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Plus, Copy, Check, Trash2, Coins, ShieldCheck,
  BookOpen, Layers, Users, ExternalLink, LogOut, Settings, UserPlus,
  Menu, X, Moon, Sun, Globe, Lock, Hash, Download, Search, Eye, Edit3, Link2,
  ArrowLeft, ArrowRight, HelpCircle
} from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useAuth } from '../context/AuthContext';
import AiCollectionModal from '../components/AiCollectionModal';
import CollectionCardsModal from '../components/CollectionCardsModal';
import QuestionBankManager from '../components/QuestionBankManager';
import CardVisual from '../components/CardVisual';
import CardImageInput from '../components/CardImageInput';
import { HelpGuideButton } from '../components/HelpGuideButton';
import { DEFAULT_PRIVILEGE_CARDS, PRIVILEGE_TEMPLATE_CATALOG, generateRoomCode, type DefaultPrivilegeCardTemplate } from '../utils/defaultPrivileges';
import {
  computeCalendarEconomy,
  formatShortEsDate,
  type ControlClassInfo,
  type ControlCourse,
} from '../utils/calendarEconomy';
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
  } | null>(null);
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
    common: 2,
    rare: 0,
    epic: 0,
    legendary: 1,
  });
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

  const handleToggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    if (next) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      localStorage.setItem('magrana_edukard_theme', 'dark');
      localStorage.setItem('magrana_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      localStorage.setItem('magrana_edukard_theme', 'light');
      localStorage.setItem('magrana_theme', 'light');
    }
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'MAGRANA_THEME_CHANGE', theme: next ? 'dark' : 'light' }, '*');
      }
    } catch {
      // ignore
    }
  };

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
    setRoomLinkedClassIds(new Set<string>((classLinksRes.data || []).map((x: any) => String(x.class_id))));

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
      return isNone ? `Coste: ${coinCost} 🪙 (y destruye esta carta)` : `${base} + ${coinCost} 🪙`;
    };

    if (card.requirement_type === 'none') return withCoins('Solo consume esta carta', true);
    if (card.requirement_type === 'rarity_mix' && card.requirement_rarities) {
      const parts = (['common', 'rare', 'epic', 'legendary'] as CardRarity[])
        .map((r) => {
          const n = Math.max(0, Number(card.requirement_rarities?.[r]) || 0);
          if (n <= 0) return null;
          return `${n} ${RARITY_META[r].label}${n > 1 ? 's' : ''}`;
        })
        .filter(Boolean);
      if (parts.length === 0) return withCoins('Solo consume esta carta', true);
      return withCoins(`Sacrifica ${parts.join(' + ')} de temario`);
    }
    if (card.requirement_type === 'collection_count') {
      return withCoins(`Sacrifica ${card.requirement_count} ${card.requirement_count === 1 ? 'carta' : 'cartas'} de temario`);
    }
    if (card.requirement_type === 'rarity_count') {
      const rLabel = RARITY_META[card.requirement_rarity || 'rare'].label.toLowerCase();
      return withCoins(`Sacrifica ${card.requirement_count} ${rLabel}${card.requirement_count > 1 ? 's' : ''}`);
    }
    if (card.requirement_type === 'specific_card_copies') {
      const target = roomStudyCards.find((sc) => sc.id === card.requirement_card_id);
      return withCoins(`Sacrifica x${card.requirement_count} «${target?.title || 'carta concreta'}»`);
    }
    if (card.requirement_type === 'same_card_copies') {
      return withCoins(`Requiere x${card.requirement_count} copias de esta carta`);
    }
    return withCoins('Solo consume esta carta', true);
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
        alert(error.message || 'No se pudo vincular el banco. Comprueba que SQL v5 esté ejecutado.');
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
      alert(error?.message || 'Error al crear la sala');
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
      alert('Solo el docente creador puede eliminar la gamificación.');
      return;
    }
    if (!window.confirm(`¿Eliminar definitivamente la gamificación «${room.title}» y todo el inventario de alumnos asociado?`)) {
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
        alert('El resto de cambios se guardaron, pero para usar "Coste en monedas" ejecuta antes SQL v8 en Supabase.');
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
          ? `Recibe ${newPrivEffectCoins} monedas al instante al superar la pregunta flash.`
          : 'Efecto personalizado definido por el docente.'),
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
    if (!window.confirm('¿Eliminar esta carta de privilegio de la gamificación?')) return;
    await supabase.from('edukard_cards').delete().eq('id', cardId);
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const handleApplyBalancedPrivilegeDeck = async () => {
    if (!selectedRoomId || !user?.id) return;
    const ok = window.confirm(
      '¿Actualizar esta gamificación al nuevo mazo equilibrado v8?\n\n' +
        '• Añade Silencio Estratégico, Escudo del Voluntario y Apodo Honorífico.\n' +
        '• Actualiza los requisitos por rareza de las cartas base existentes.\n' +
        '• Retira/desactiva las cartas antiguas disruptivas (Elegir Sitio Hoy, Elegir Pareja o Grupo).\n' +
        '• Conserva cualquier carta personalizada que hayas creado.'
    );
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
    showToast('Mazo de privilegios actualizado a v8');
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
    showToast(status === 'approved' ? 'Canje aprobado' : 'Canje rechazado y reembolsado');
    if (selectedRoomId) await loadRoomDetail(selectedRoomId);
  };

  const handleGiveBonusCoins = async (wallet: EdukardWallet, amount: number) => {
    if (!selectedRoomId) return;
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
      const { data, error } = await supabase.rpc('edukard_teacher_adjust_card', {
        p_room_id: selectedRoomId,
        p_student_key: studentKey,
        p_card_id: cardId,
        p_delta: delta,
      });
      if (error || (data && data.ok === false)) {
        // Fallback directo a edukard_inventory si la RPC no está disponible
        const { data: existing } = await supabase
          .from('edukard_inventory')
          .select('id, quantity')
          .eq('room_id', selectedRoomId)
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
            room_id: selectedRoomId,
            student_key: studentKey,
            card_id: cardId,
            quantity: delta,
            ever_owned: true,
          });
        }
      }
      await loadRoomDetail(selectedRoomId);
      showToast(delta > 0 ? 'Carta añadida al alumno' : 'Carta retirada del alumno');
    } finally {
      setAdjustingCard(null);
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    if (!window.confirm('¿Eliminar esta colección y todas sus cartas?')) return;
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
        setCloneNotice(`⚠️ ${data?.error || error?.message || 'No se pudo clonar. Ejecuta SQL v3 en Supabase.'}`);
      } else {
        setCloneNotice(`✅ «${col.title}» clonada a tus colecciones (${data.cards_copied || 0} cartas).`);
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
      setInviteStatusMsg('✅ Invitación enviada. Le aparecerá en su Bandeja Central de Magrana para aceptar.');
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
      ? 'Mis Gamificaciones'
      : activeTab === 'collections'
      ? 'Colecciones'
      : activeTab === 'questions'
      ? 'Banco de Preguntas'
      : 'Explorar Comunidad';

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
          <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-lg">
            {currentTabName}
          </span>
          <button
            type="button"
            onClick={handleToggleDarkMode}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-200 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
            title={isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}
          >
            {isDarkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-200 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
            aria-label="Abrir menú de navegación"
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
            title="Ir a inicio de Magrana Edukard"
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
            aria-label="Cerrar menú"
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
            <span className="truncate">Crear cartas con IA</span>
          </button>
        </div>

        {/* Navegación principal agrupada: En clase vs Mi Biblioteca */}
        <nav className="flex-1 flex flex-col gap-5 z-10 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              En clase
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
                <span className="truncate">Mis Gamificaciones</span>
              </div>
              {totalPendingRedemptions > 0 ? (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shrink-0"
                  title={`${totalPendingRedemptions} canjes pendientes de validar`}
                >
                  {totalPendingRedemptions} pend.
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
              Mi Biblioteca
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
                <span className="truncate">Colecciones de Cartas</span>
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
                <span className="truncate">Bancos de Preguntas</span>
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
              <span className="truncate">Explorar Comunidad</span>
            </button>
          </div>
        </nav>

        {/* Sección inferior estandarizada */}
        <div className="mt-auto flex flex-col gap-2.5 z-10 border-t border-slate-700/80 pt-4 shrink-0">

          <div className="flex items-center gap-1.5">
            <div className="flex-1 flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/5 border border-slate-700/80 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-xs font-black text-white shrink-0">
                {(user?.name || 'D').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{user?.name || 'Docente'}</div>
                <div className="text-[10px] text-slate-400 truncate">Panel Docente</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleDarkMode}
              title={isDarkMode ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
              className="p-3 rounded-2xl border bg-white/5 hover:bg-white/15 border-slate-600/80 text-slate-200 transition-all cursor-pointer shrink-0"
            >
              {isDarkMode ? <Sun size={17} className="text-amber-300" /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              onClick={logout}
              title="Cerrar sesión"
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
                Cargando Magrana Edukard...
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
          <section className="max-w-6xl mx-auto space-y-6">
            <div className="magrana-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Colecciones de Temario
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Crea mazos de cartas de estudio con IA a partir de tus apuntes y actívalos en cualquier gamificación.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <HelpGuideButton
                  title="Guía rápida · Colecciones"
                  subtitle="Cartas de temario para repasar sin exponer preguntas de examen."
                  items={[
                    {
                      label: 'Generación con IA',
                      description: 'Pega un tema o resumen de tus apuntes y Edukard genera un prompt listo para crear 15–30 cartas con preguntas flash.',
                    },
                    {
                      label: 'Reutilizables',
                      description: 'Una misma colección puede activarse en varias gamificaciones distintas a la vez.',
                    },
                    {
                      label: 'Sin mezclar exámenes',
                      description: 'Las preguntas flash salen únicamente de estas cartas de estudio, nunca de tu banco de Magrana Exámenes.',
                    },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => setShowAiModal(true)}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Nueva colección con IA</span>
                </button>
              </div>
            </div>

            {collections.length > 0 && (
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={collectionSearch}
                  onChange={(e) => setCollectionSearch(e.target.value)}
                  placeholder="Buscar colección por título, asignatura o #hashtag..."
                  className="magrana-input w-full pl-10 pr-8 py-2.5 rounded-xl text-xs font-medium"
                />
                {collectionSearch && (
                  <button
                    type="button"
                    onClick={() => setCollectionSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {collections.length === 0 ? (
              <div className="magrana-card rounded-2xl p-12 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                  <BookOpen className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Aún no tienes colecciones de temario
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  Pulsa «Nueva colección con IA», pega tu temario y en segundos tendrás cartas coleccionables con preguntas flash listas para tus sobres.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {collections
                  .filter((col) => {
                    const q = collectionSearch.trim().toLowerCase();
                    if (!q) return true;
                    const tagsStr = Array.isArray(col.tags) ? col.tags.join(' ') : '';
                    return (
                      col.title.toLowerCase().includes(q) ||
                      (col.subject || '').toLowerCase().includes(q) ||
                      (col.description || '').toLowerCase().includes(q) ||
                      tagsStr.toLowerCase().includes(q)
                    );
                  })
                  .map((col) => {
                  const colTags = Array.isArray(col.tags) ? col.tags : [];
                  const isEditingTags = editingTagsColId === col.id;
                  return (
                    <div
                      key={col.id}
                      className="magrana-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                            {col.subject || 'Temario'}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-slate-800 dark:text-white">
                            {collectionCardCounts[col.id] || 0} cartas
                          </span>
                        </div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white">{col.title}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{col.description}</p>

                        {/* Hashtags */}
                        {isEditingTags ? (
                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              type="text"
                              value={editingTagsValue}
                              onChange={(e) => setEditingTagsValue(e.target.value)}
                              placeholder="#biologia #4eso"
                              className="flex-1 px-2.5 py-1 rounded-lg magrana-input text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCollectionTags(col.id)}
                              className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                            >
                              Guardar
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {colTags.map((t) => (
                              <span
                                key={t}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300"
                              >
                                #{t}
                              </span>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTagsColId(col.id);
                                setEditingTagsValue(colTags.map((t) => `#${t}`).join(' '));
                              }}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-amber-700 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Hash className="w-2.5 h-2.5" />
                              <span>{colTags.length > 0 ? 'Editar' : 'Añadir #tags'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/70">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectingCollection({ col, readOnly: false })}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver / Editar cartas</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCollectionPublic(col)}
                            title={col.is_public ? 'Visible en Explorar Comunidad. Pulsa para hacerla privada.' : 'Privada. Pulsa para compartirla en la Comunidad.'}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                              col.is_public
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300/80'
                            }`}
                          >
                            {col.is_public ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            <span>{col.is_public ? 'Pública' : 'Privada'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteCollection(col.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : activeTab === 'explore' ? (
          /* ── TAB EXPLORAR COMUNIDAD ── */
          <section className="max-w-6xl mx-auto space-y-6">
            <div className="magrana-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Explorar Comunidad Edukard
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Descubre colecciones de temario compartidas por otros docentes, filtra por #hashtag y clónalas en 1 clic.
                </p>
              </div>
              <HelpGuideButton
                title="Comunidad Magrana Edukard"
                subtitle="Comparte y reutiliza colecciones de temario."
                items={[
                  {
                    label: 'Públicas por defecto',
                    description: 'Las colecciones que creas se comparten automáticamente para ayudar a otros docentes, pero puedes marcarlas como Privadas en cualquier momento.',
                  },
                  {
                    label: 'Clonado independiente',
                    description: 'Al clonar una colección, obtienes tu propia copia en «Mis Colecciones» lista para activar en cualquiera de tus gamificaciones.',
                  },
                ]}
              />
            </div>

            {/* Buscador + Hashtags populares */}
            <div className="magrana-card rounded-2xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={exploreQuery}
                  onChange={(e) => setExploreQuery(e.target.value)}
                  placeholder="Buscar por título, asignatura o #hashtag (ej. #biologia, #4eso)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl magrana-input text-sm"
                />
              </div>

              {(() => {
                const allTags = Array.from(
                  new Set(
                    communityCollections.flatMap((c) => (Array.isArray(c.tags) ? c.tags : []))
                  )
                ).slice(0, 16);
                if (allTags.length === 0) return null;
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                      Hashtags:
                    </span>
                    {allTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setExploreQuery(`#${tag}`)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                    {exploreQuery && (
                      <button
                        type="button"
                        onClick={() => setExploreQuery('')}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Limpiar filtro
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {cloneNotice && (
              <div className="p-3.5 rounded-xl magrana-card text-xs font-bold text-slate-900 dark:text-white">
                {cloneNotice}
              </div>
            )}

            {(() => {
              const q = exploreQuery.trim().toLowerCase().replace(/^#+/, '');
              const filtered = communityCollections.filter((col) => {
                if (!q) return true;
                const tagsStr = (Array.isArray(col.tags) ? col.tags : []).join(' ').toLowerCase();
                return (
                  (col.title || '').toLowerCase().includes(q) ||
                  (col.subject || '').toLowerCase().includes(q) ||
                  (col.description || '').toLowerCase().includes(q) ||
                  tagsStr.includes(q)
                );
              });

              if (filtered.length === 0) {
                return (
                  <div className="magrana-card rounded-2xl p-12 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    No se encontraron colecciones públicas con ese criterio.
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filtered.map((col) => {
                    const colTags = Array.isArray(col.tags) ? col.tags : [];
                    const isMine = col.teacher_id === user?.id;
                    return (
                      <div
                        key={col.id}
                        className="magrana-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                              {col.subject || 'Temario'}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Por {col.author_name || 'Docente'}
                            </span>
                          </div>
                          <h3 className="text-base font-black text-slate-900 dark:text-white">{col.title}</h3>
                          <p className="text-xs text-slate-600 dark:text-slate-300">{col.description}</p>
                          {colTags.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {colTags.map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => setExploreQuery(`#${t}`)}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 cursor-pointer"
                                >
                                  #{t}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/70">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                            {col.downloads_count || 0} clonados
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectingCollection({ col, readOnly: true })}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver cartas</span>
                            </button>
                            {isMine ? (
                              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                Es tuya
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={cloningId === col.id}
                                onClick={() => handleCloneCommunityCollection(col)}
                                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{cloningId === col.id ? 'Clonando...' : 'Clonar'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </section>
        ) : (
          /* ── TAB MIS GAMIFICACIONES ── */
          <div className="max-w-6xl mx-auto space-y-5">
            {!selectedRoom ? (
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
                              onClick={() => {
                                setSelectedRoomId(r.id);
                                setRoomSubTab('students');
                              }}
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
                        const openRoom = () => {
                          setSelectedRoomId(r.id);
                          setRoomSubTab(isReady ? 'students' : 'content');
                        };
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
                                setSelectedRoomId(r.id);
                                setRoomSubTab('students');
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
                      <span>Volver a Mis Gamificaciones</span>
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
                        Sobre: <strong>{selectedRoom.pack_cost} 🪙</strong> ({selectedRoom.cards_per_pack} cartas) ·{' '}
                        {linkedClassesCount} {linkedClassesCount === 1 ? 'clase vinculada' : 'clases vinculadas'} ·{' '}
                        {linkedCollectionIds.size} {linkedCollectionIds.size === 1 ? 'colección' : 'colecciones'}
                        {selectedRoom.require_flash_on_play ? ' · ⚡ Flash activa' : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/play/${selectedRoom.code}`}
                        target="_blank"
                        className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                      >
                        <span>Vista Alumno</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Checklist guiado de puesta en marcha (se oculta automáticamente cuando está lista) */}
                  {needsSetup && (
                    <div className="rounded-2xl p-4 bg-amber-50/90 dark:bg-amber-950/25 border border-amber-300/60 dark:border-amber-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          Puesta en marcha rápida
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-200">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            ✓ 1. Gamificación creada
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              linkedCollectionIds.size > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {linkedCollectionIds.size > 0 ? '✓' : '○'} 2. Activar temario
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              linkedClassesCount > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {linkedClassesCount > 0 ? '✓' : '○'} 3. Vincular clase de Control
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
                            Activar temario →
                          </button>
                        )}
                        {linkedClassesCount === 0 && (
                          <button
                            type="button"
                            onClick={() => setRoomSubTab('settings')}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-400/60 text-amber-900 dark:text-amber-300 text-xs font-extrabold cursor-pointer"
                          >
                            Vincular clases →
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
                        label: `👥 Alumnos y Canjes`,
                        count: wallets.length,
                        alert: pendingValidationsCount > 0,
                        alertCount: pendingValidationsCount,
                      },
                      { id: 'privileges', label: `⭐ Privilegios`, count: activePrivCount, alert: false },
                      {
                        id: 'content',
                        label: `📚 Contenido activo`,
                        count: linkedCollectionIds.size + linkedQuestionBankIds.size,
                        alert: false,
                      },
                      { id: 'settings', label: `⚙️ Ajustes`, count: null, alert: false },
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
                            {tab.alertCount} pend.
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* SUBTAB CONTENIDO ACTIVO: Colecciones de Temario + Bancos de Preguntas Flash en una sola vista */}
                  {roomSubTab === 'content' && (
                    <div className="space-y-5">
                    <div className="magrana-card rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white">
                            1. Colecciones de Cartas activas en sobres ({linkedCollectionIds.size})
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            Activa las colecciones de tu biblioteca disponibles para esta clase. Con varias asignaturas activas, el alumno elige qué sobre abrir.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAiModal(true)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          + Crear colección con IA
                        </button>
                      </div>

                      {/* Colecciones de otros co-editores activas en esta gamificación */}
                      {roomActiveCollections.filter((c) => c.teacher_id !== user?.id).length > 0 && (
                        <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-700/80">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">
                            Colecciones activas de co-editores
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {roomActiveCollections
                              .filter((c) => c.teacher_id !== user?.id)
                              .map((col) => (
                                <div
                                  key={col.id}
                                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/30"
                                >
                                  <div className="min-w-0">
                                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                      {col.title}
                                    </div>
                                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                      {col.subject || 'Temario'} · {col.author_name || 'Co-editor'}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setInspectingCollection({ col, readOnly: true })}
                                      className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Ver</span>
                                    </button>
                                    {selectedRoom.teacher_id === user?.id && (
                                      <button
                                        type="button"
                                        onClick={() => handleToggleCollectionInRoom(col.id)}
                                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                                      >
                                        Quitar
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
                            Todavía no tienes colecciones de temario. Crea una con IA en segundos.
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowAiModal(true)}
                            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                          >
                            Crear colección con IA
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Tus colecciones disponibles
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
                                      onChange={() => handleToggleCollectionInRoom(col.id)}
                                      className="w-4 h-4 accent-emerald-600 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                        {col.title}
                                      </div>
                                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                        {col.subject || 'General'} · {collectionCardCounts[col.id] || 0} cartas
                                      </div>
                                    </div>
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => setInspectingCollection({ col, readOnly: false })}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Cartas</span>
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
                            2. Bancos de Preguntas Flash activos ({linkedQuestionBankIds.size})
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            Activa los bancos de preguntas que quieres usar en esta gamificación (ej. durante el 1º trimestre activa solo Tema 1, 2 y 3).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('questions')}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          + Gestionar Banco de Preguntas
                        </button>
                      </div>

                      {roomActiveQuestionBanks.filter((b) => b.teacher_id !== user?.id).length > 0 && (
                        <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-700/80">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">
                            Bancos activos de co-editores
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {roomActiveQuestionBanks
                              .filter((b) => b.teacher_id !== user?.id)
                              .map((bank) => (
                                <div
                                  key={bank.id}
                                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/30"
                                >
                                  <div className="min-w-0">
                                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                      {bank.title}
                                    </div>
                                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                      {bank.subject || 'Banco compartido'}
                                    </div>
                                  </div>
                                  {selectedRoom.teacher_id === user?.id && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleQuestionBankInRoom(bank.id)}
                                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer shrink-0"
                                    >
                                      Quitar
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
                            Todavía no tienes bancos de preguntas. Crea uno en la pestaña <strong>Banco de Preguntas</strong> del menú izquierdo.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveTab('questions')}
                            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                          >
                            Ir a Banco de Preguntas →
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Tus bancos de preguntas disponibles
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
                                      onChange={() => handleToggleQuestionBankInRoom(bank.id)}
                                      className="w-4 h-4 accent-emerald-600 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                        {bank.title}
                                      </div>
                                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                        {bank.subject || 'General'} · {qCount} {qCount === 1 ? 'pregunta' : 'preguntas'}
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
                                    {active ? 'Activo' : 'Inactivo'}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                    </div>
                  )}

                  {/* SUBTAB 2: Cartas de Privilegio (tarjetas limpias; requisitos dentro de Editar) */}
                  {roomSubTab === 'privileges' && (
                    <div className="magrana-card rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Al jugarse, cada privilegio <strong>se consume junto con las cartas exigidas</strong>. Pulsa <strong>Editar</strong> en cualquier carta para cambiar su requisito, ámbito o monedas.
                        </p>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={handleApplyBalancedPrivilegeDeck}
                            title="Actualiza esta gamificación existente al nuevo mazo equilibrado v8 sin borrar tus cartas personalizadas"
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold cursor-pointer"
                          >
                            🔄 Actualizar a mazo v8
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowPrivilegeCatalog((p) => !p);
                              setShowNewPrivilegeForm(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-extrabold cursor-pointer"
                          >
                            📚 Galería de efectos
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
                            <span>Nueva carta</span>
                          </button>
                        </div>
                      </div>

                      {/* Galería rápida de efectos predeterminados */}
                      {showPrivilegeCatalog && (
                        <div className="p-4 rounded-xl magrana-well space-y-3 border-2 border-amber-500/40 animate-fade-in">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                              Galería de efectos predeterminados (añadir en 1 clic)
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
                                          {RARITY_META[tpl.rarity].label}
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
                                    {alreadyAdded ? 'Añadida' : '+ Añadir'}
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
                          teacher_id: user?.id || '',
                          collection_id: null,
                          room_id: selectedRoom.id,
                          kind: 'privilege',
                          title: newPrivTitle.trim() || 'Nuevo Privilegio',
                          summary:
                            newPrivSummary.trim() ||
                            (newPrivEffectType === 'coins'
                              ? `Recibe +${newPrivEffectCoins} monedas al instante.`
                              : 'Efecto personalizado definido por el docente.'),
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
                                Crear carta de privilegio personalizada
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
                                    title="Emoji de la carta"
                                  />
                                  <input
                                    type="text"
                                    required
                                    value={newPrivTitle}
                                    onChange={(e) => setNewPrivTitle(e.target.value)}
                                    placeholder="Título (ej. Bonus de Examen +0,25)"
                                    className="sm:col-span-6 px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
                                  />
                                  <select
                                    value={newPrivRarity}
                                    onChange={(e) => setNewPrivRarity(e.target.value as CardRarity)}
                                    className="sm:col-span-4 px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
                                  >
                                    <option value="common">Común</option>
                                    <option value="rare">Rara</option>
                                    <option value="epic">Épica</option>
                                    <option value="legendary">Legendaria</option>
                                  </select>
                                </div>
                                <input
                                  type="text"
                                  required
                                  value={newPrivSummary}
                                  onChange={(e) => setNewPrivSummary(e.target.value)}
                                  placeholder="Descripción del efecto (ej. Suma +0,25 en el próximo examen)"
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
                                    <span className="block">Ámbito / Asignatura:</span>
                                    <select
                                      value={newPrivScopeColId}
                                      onChange={(e) => setNewPrivScopeColId(e.target.value)}
                                      className="w-full px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                                    >
                                      <option value="">🌍 Global (toda la gamificación)</option>
                                      {roomActiveCollections.map((c) => (
                                        <option key={c.id} value={c.id}>
                                          📚 Solo {c.subject || c.title} ({c.title})
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                                    <span className="block">Tipo de efecto:</span>
                                    <div className="flex items-center gap-2">
                                      <select
                                        value={newPrivEffectType}
                                        onChange={(e) => setNewPrivEffectType(e.target.value as CardEffectType)}
                                        className="flex-1 px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                                      >
                                        <option value="manual">🎓 Privilegio en aula (validación docente)</option>
                                        <option value="coins">🪙 Monedas automáticas al instante</option>
                                      </select>
                                      {newPrivEffectType === 'coins' && (
                                        <input
                                          type="number"
                                          min={5}
                                          max={500}
                                          value={newPrivEffectCoins}
                                          onChange={(e) => setNewPrivEffectCoins(Math.max(5, Number(e.target.value) || 20))}
                                          className="w-16 px-2 py-1.5 rounded-lg magrana-input text-center text-xs font-bold"
                                          title="Monedas otorgadas"
                                        />
                                      )}
                                    </div>
                                  </label>
                                </div>
                                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/70">
                                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    <span className="font-bold">Requisito de cartas:</span>
                                    <select
                                      value={newPrivReqType}
                                      onChange={(e) => setNewPrivReqType(e.target.value as RequirementType)}
                                      className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                                    >
                                      <option value="none">Ninguno (solo destruir esta)</option>
                                      <option value="rarity_mix">Combinación por rarezas (ej. 2 Comunes + 1 Legendaria)</option>
                                      <option value="collection_count">Sacrificar X cartas de temario (cualquier rareza)</option>
                                      <option value="rarity_count">Sacrificar X cartas de una rareza</option>
                                      <option value="specific_card_copies">Sacrificar X copias de una carta concreta</option>
                                      <option value="same_card_copies">Tener X copias de esta misma carta</option>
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
                                        <option value="common">Común</option>
                                        <option value="rare">Rara</option>
                                        <option value="epic">Épica</option>
                                        <option value="legendary">Legendaria</option>
                                      </select>
                                    )}
                                    {newPrivReqType === 'specific_card_copies' && (
                                      <select
                                        value={newPrivReqCardId}
                                        onChange={(e) => setNewPrivReqCardId(e.target.value)}
                                        className="px-2.5 py-1.5 rounded-lg magrana-input text-xs max-w-[260px]"
                                      >
                                        <option value="">Selecciona carta del temario...</option>
                                        {roomStudyCards.map((sc) => (
                                          <option key={sc.id} value={sc.id}>
                                            {sc.icon} {sc.title} ({RARITY_META[sc.rarity].label})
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
                                          <span>{RARITY_META[r].label}</span>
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
                                    <span className="font-bold">Coste en monedas al activar (opcional):</span>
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
                                      (0 = sin coste en monedas; combinable con el sacrificio de cartas)
                                    </span>
                                  </div>
                                </div>
                                <div className="flex justify-end">
                                  <button
                                    type="submit"
                                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                                  >
                                    Guardar carta
                                  </button>
                                </div>
                              </div>
                              <div className="lg:col-span-4 max-w-[210px] w-full mx-auto">
                                <div className="text-[10px] font-black uppercase tracking-wider text-center text-slate-500 dark:text-slate-400 mb-1.5">
                                  Vista previa TCG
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

                      {/* Grid limpio de cartas de privilegio */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {roomPrivilegeCards.map((card) => {
                          const isEditing = editingPrivId === card.id;
                          const canEditCard =
                            card.teacher_id === user?.id || selectedRoom.teacher_id === user?.id;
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
                                      Editando privilegio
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
                                          <option value="common">Común</option>
                                          <option value="rare">Rara</option>
                                          <option value="epic">Épica</option>
                                          <option value="legendary">Legendaria</option>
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
                                          <option value="">🌍 Ámbito Global</option>
                                          {roomActiveCollections.map((c) => (
                                            <option key={c.id} value={c.id}>
                                              📚 Solo {c.subject || c.title} ({c.title})
                                            </option>
                                          ))}
                                        </select>
                                        <div className="flex items-center gap-2">
                                          <select
                                            value={editPrivEffectType}
                                            onChange={(e) => setEditPrivEffectType(e.target.value as CardEffectType)}
                                            className="flex-1 px-2.5 py-1.5 rounded-lg magrana-input text-xs font-semibold"
                                          >
                                            <option value="manual">🎓 Privilegio manual</option>
                                            <option value="coins">🪙 Monedas automáticas</option>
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
                                            Requisito al jugar:
                                          </span>
                                          <select
                                            value={editPrivReqType}
                                            onChange={(e) => setEditPrivReqType(e.target.value as RequirementType)}
                                            className="px-2.5 py-1.5 rounded-lg magrana-input text-xs font-medium"
                                          >
                                            <option value="none">Ninguno (solo destruir esta)</option>
                                            <option value="collection_count">Sacrificar X cartas de temario</option>
                                            <option value="rarity_mix">Combinación por rarezas (ej. 2 Comunes + 1 Legendaria)</option>
                                            <option value="rarity_count">Sacrificar X cartas de una rareza</option>
                                            <option value="specific_card_copies">Sacrificar X copias de una carta concreta</option>
                                            <option value="same_card_copies">Tener X copias de esta misma carta</option>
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
                                              <option value="common">Común</option>
                                              <option value="rare">Rara</option>
                                              <option value="epic">Épica</option>
                                              <option value="legendary">Legendaria</option>
                                            </select>
                                          )}
                                          {editPrivReqType === 'specific_card_copies' && (
                                            <select
                                              value={editPrivReqCardId}
                                              onChange={(e) => setEditPrivReqCardId(e.target.value)}
                                              className="px-2.5 py-1.5 rounded-lg magrana-input text-xs max-w-[240px]"
                                            >
                                              <option value="">Selecciona carta del temario...</option>
                                              {roomStudyCards.map((sc) => (
                                                <option key={sc.id} value={sc.id}>
                                                  {sc.icon} {sc.title} ({RARITY_META[sc.rarity].label})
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
                                                <span>{RARITY_META[r].label}</span>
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
                                            Coste en monedas al activar:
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
                                            (0 = sin coste en monedas)
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingPrivId(null)}
                                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
                                        >
                                          Cancelar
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
                                            showToast('Privilegio actualizado');
                                          }}
                                          className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                                        >
                                          Guardar cambios
                                        </button>
                                      </div>
                                    </div>
                                    <div className="lg:col-span-4 max-w-[210px] w-full mx-auto">
                                      <div className="text-[10px] font-black uppercase tracking-wider text-center text-slate-500 dark:text-slate-400 mb-1.5">
                                        Vista previa TCG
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
                                            {RARITY_META[card.rarity].label}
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
                                        <span>Activa</span>
                                      </label>
                                    ) : (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                                        Otro docente
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                        🔥 {formatPrivilegeRequirement(card)}
                                      </span>
                                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                                        {card.scope_label ? `📚 ${card.scope_label}` : '🌍 Global'}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewPrivCard(card)}
                                        className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-indigo-500/20 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                        title="Previsualizar carta TCG"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>Previsualizar</span>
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
                                            <span>Editar</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeletePrivilegeCard(card.id)}
                                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                                            title="Eliminar carta"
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
                    </div>
                  )}

                  {/* SUBTAB 3: Alumnos y Canjes (Validaciones + Control de Alumnos juntos) */}
                  {roomSubTab === 'students' && (() => {
                    const visibleRedemptions =
                      validationFilter === 'mine'
                        ? redemptions.filter(
                            (r) => !r.target_teacher_id || r.target_teacher_id === user?.id
                          )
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
                                <div
                                  key={red.id}
                                  className="p-3.5 rounded-xl magrana-well space-y-2.5"
                                >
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
                                          onClick={() => handleResolveRedemption(red.id, 'approved', draftNote)}
                                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
                                        >
                                          ✓ Aceptar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleResolveRedemption(red.id, 'rejected', draftNote)}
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
                                onClick={() => setRoomSubTab('settings')}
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
                                          <strong className="text-amber-700 dark:text-amber-300">
                                            {w.coins} 🪙
                                          </strong>
                                        </span>
                                        <span>Sobres: {w.packs_opened}</span>
                                        <span>
                                          Cartas:{' '}
                                          <strong className="text-slate-900 dark:text-white">
                                            {totalCopies}
                                          </strong>{' '}
                                          ({privilegeCopies} ⭐)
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
                                        onClick={() => handleGiveBonusCoins(w, 15)}
                                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Coins className="w-3.5 h-3.5" />
                                        <span>+15</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleGiveBonusCoins(w, selectedRoom.pack_cost || 30)}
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
                                      Saldo: <strong className="text-amber-700 dark:text-amber-300">{selectedWallet.coins} 🪙</strong> · Sobres abiertos: {selectedWallet.packs_opened}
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

                                {/* Ajustar monedas manualmente */}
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
                                          await handleGiveBonusCoins(selectedWallet, amt);
                                          showToast(amt > 0 ? `+${amt} monedas añadidas` : `${amt} monedas retiradas`);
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
                                          await handleGiveBonusCoins(selectedWallet, customCoinDelta);
                                          showToast(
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

                                {/* Dar una carta manualmente */}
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
                                      onClick={() =>
                                        handleAdjustStudentCard(selectedWallet.student_key, giveCardId, 1)
                                      }
                                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
                                    >
                                      + Dar 1 copia
                                    </button>
                                  </div>
                                </div>

                                {/* Inventario actual del alumno */}
                                <div className="space-y-3">
                                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Cartas que tiene actualmente ({selectedInv.reduce((a, b) => a + b.quantity, 0)} copias)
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
                                                  handleAdjustStudentCard(
                                                    selectedWallet.student_key,
                                                    item.card_id,
                                                    -1
                                                  )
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
                                                  handleAdjustStudentCard(
                                                    selectedWallet.student_key,
                                                    item.card_id,
                                                    1
                                                  )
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
                                                  handleAdjustStudentCard(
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
                  })()}

                  {/* SUBTAB 4: Ajustes (Calculadora Economía sincronizada con Control, Clases vinculadas, Monedas automáticas, General, Co-editores, Eliminar) */}
                  {roomSubTab === 'settings' && (() => {
                    const packCost = Math.max(5, editRoomPackCost || 30);
                    const startCoins = Math.max(0, editRoomStartCoins || 0);
                    const activeColsCount = roomActiveCollections.length;
                    const activeCardsCount = roomStudyCards.length;
                    const safeCols = Math.max(1, calcCollections || 1);

                    const avgCardsPerCol =
                      activeColsCount > 0 && activeCardsCount > 0
                        ? activeCardsCount / activeColsCount
                        : 16;
                    const estimatedTotalCards =
                      activeColsCount > 0 && safeCols === activeColsCount && activeCardsCount > 0
                        ? activeCardsCount
                        : Math.round(safeCols * avgCardsPerCol);
                    const cardsPerPack = Math.max(1, selectedRoom.cards_per_pack || 3);
                    // Calibrado con Monte Carlo (~1,125 sobres por carta distinta de temario con sobres de 3 cartas)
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

                    // Si "lo que queda de curso" da 0 sesiones (curso ya terminado o futuro), caer a curso completo automáticamente
                    const fellBackToFullCourse =
                      Boolean(rawAutoEcon?.hasSchedule) &&
                      calcScope === 'remaining' &&
                      (rawAutoEcon?.rawClassDays ?? 0) === 0;
                    const autoEcon = fellBackToFullCourse && activeCalcClass
                      ? computeCalendarEconomy({
                          cls: activeCalcClass,
                          course: activeCalcCourse,
                          scope: 'full_course',
                          extraWeeksOff,
                        })
                      : rawAutoEcon;

                    const isUsingAutoCalendar =
                      calcMode === 'auto' && Boolean(activeCalcClass && autoEcon?.hasSchedule);

                    const effectiveWeeks = isUsingAutoCalendar && autoEcon
                      ? autoEcon.effectiveWeeks
                      : Math.max(1, calcWeeks || 1);
                    const effectiveSessions = isUsingAutoCalendar && autoEcon
                      ? autoEcon.effectiveClassDays
                      : Math.max(1, effectiveWeeks * Math.max(1, calcSessionsPerWeek || 1));

                    const netCoinsNeeded = Math.max(0, targetBudget - startCoins);
                    const recWeeklyCoins = Math.max(15, Math.round(netCoinsNeeded / effectiveWeeks));
                    const recCoinsPerSession = Math.max(5, Math.round(netCoinsNeeded / effectiveSessions));
                    const estPacksPerStudent = Math.round((startCoins + recWeeklyCoins * effectiveWeeks) / packCost);
                    const estPacksPerWeek = recWeeklyCoins / packCost;
                    const estClassManualRedemptionsWeek = (estPacksPerWeek * 0.221 * 30 * 0.65).toFixed(1);

                    return (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Tarjeta 0: Calculadora de Economía del Aula (sincronizada con horario y festivos de Magrana Control) */}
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
                            {roomActiveCollections.length > 0 && calcColsOverride && calcCollections !== roomActiveCollections.length && (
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
                              {/* Selectores de clase vinculada + tramo del curso */}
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

                              {/* Resumen real extraído del calendario de Magrana Control */}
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
                                    {autoEcon.rawClassDays} sesiones ({autoEcon.rawClassHours} h) en {autoEcon.rawActiveWeeks} sem
                                  </span>
                                  <span>
                                    <strong className="text-amber-700 dark:text-amber-300">Festivos descontados:</strong>{' '}
                                    {autoEcon.holidayDaysSkipped} {autoEcon.holidayDaysSkipped === 1 ? 'día de clase' : 'días de clase'}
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

                              {/* Ajustes finos: FP Dual, recuperaciones y colecciones */}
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
                                    onChange={(e) => setCalcDualWeeks(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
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
                            {/* Presets de calendarios reales (modo manual o sin clase vinculada) */}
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

                        {/* Resultados calculados */}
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
                            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                              90–95%
                            </div>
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
                      {selectedRoom.teacher_id === user?.id && (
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
                  })()}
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
                Vista previa TCG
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
          onClose={() => setInspectingCollection(null)}
          onChanged={() => {
            loadBase();
            if (selectedRoomId) loadRoomDetail(selectedRoomId);
          }}
          onCloneClick={async (col) => {
            await handleCloneCommunityCollection(col);
            setInspectingCollection(null);
          }}
          cloning={cloningId === inspectingCollection.col.id}
        />
      )}
    </div>
  );
}
