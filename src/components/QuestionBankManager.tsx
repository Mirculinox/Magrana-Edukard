import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus, Trash2, ArrowLeft, ArrowRight, Sparkles, Copy, Check, X, HelpCircle, Edit3,
} from 'lucide-react';
import { supabase } from '../utils/supabase';
import { HelpGuideButton } from './HelpGuideButton';
import type { EdukardQuestionBank, EdukardQuestion } from '../types/edukard';

interface QuestionBankManagerProps {
  teacherId: string;
  banks: EdukardQuestionBank[];
  questionCounts: Record<string, number>;
  onBanksChanged: () => void;
}

interface QuestionDraft {
  question: string;
  options: string[];
  correct_index: number;
}

const QBANK_DRAFT_KEY = 'edukard_draft_qbank_v1';

function loadQBankDraft() {
  try {
    const raw = localStorage.getItem(QBANK_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function QuestionBankManager({
  teacherId,
  banks,
  questionCounts,
  onBanksChanged,
}: QuestionBankManagerProps) {
  const initDraft = useMemo(() => loadQBankDraft(), []);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<EdukardQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // Create bank form (draft persisted)
  const [showNewBankForm, setShowNewBankForm] = useState<boolean>(
    Boolean(initDraft?.newBankTitle || initDraft?.newBankSubject)
  );
  const [newBankTitle, setNewBankTitle] = useState<string>(initDraft?.newBankTitle || '');
  const [newBankSubject, setNewBankSubject] = useState<string>(initDraft?.newBankSubject || '');
  const [newBankDesc, setNewBankDesc] = useState<string>(initDraft?.newBankDesc || '');

  // Edit bank form
  const [editingBank, setEditingBank] = useState(false);
  const [editBankTitle, setEditBankTitle] = useState('');
  const [editBankSubject, setEditBankSubject] = useState('');

  // Manual question form (draft persisted)
  const [showManualForm, setShowManualForm] = useState(false);
  const [qText, setQText] = useState<string>(initDraft?.qText || '');
  const [qOptions, setQOptions] = useState<string[]>(
    Array.isArray(initDraft?.qOptions) && initDraft.qOptions.length === 4
      ? initDraft.qOptions
      : ['', '', '', '']
  );
  const [qCorrectIdx, setQCorrectIdx] = useState<number>(initDraft?.qCorrectIdx || 0);

  // Edit existing question
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [editQText, setEditQText] = useState('');
  const [editQOptions, setEditQOptions] = useState<string[]>(['', '', '', '']);
  const [editQCorrectIdx, setEditQCorrectIdx] = useState(0);

  // AI bulk import (draft persisted)
  const [showAiImport, setShowAiImport] = useState(false);
  const [aiCount, setAiCount] = useState<number>(initDraft?.aiCount || 15);
  const [aiNotes, setAiNotes] = useState<string>(initDraft?.aiNotes || '');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [jsonInput, setJsonInput] = useState<string>(initDraft?.jsonInput || '');
  const [parsedDrafts, setParsedDrafts] = useState<QuestionDraft[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        QBANK_DRAFT_KEY,
        JSON.stringify({
          newBankTitle,
          newBankSubject,
          newBankDesc,
          qText,
          qOptions,
          qCorrectIdx,
          aiCount,
          aiNotes,
          jsonInput,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [newBankTitle, newBankSubject, newBankDesc, qText, qOptions, qCorrectIdx, aiCount, aiNotes, jsonInput]);

  const selectedBank = banks.find((b) => b.id === selectedBankId) || null;

  const loadQuestions = useCallback(async (bankId: string) => {
    setLoadingQuestions(true);
    try {
      const { data } = await supabase
        .from('edukard_questions')
        .select('*')
        .eq('bank_id', bankId)
        .order('created_at', { ascending: false });
      setQuestions((data || []) as EdukardQuestion[]);
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBankId) {
      loadQuestions(selectedBankId);
    } else {
      setQuestions([]);
    }
  }, [selectedBankId, loadQuestions]);

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankTitle.trim()) return;
    const { data, error } = await supabase
      .from('edukard_question_banks')
      .insert({
        teacher_id: teacherId,
        title: newBankTitle.trim(),
        subject: newBankSubject.trim(),
        description: newBankDesc.trim(),
      })
      .select()
      .single();

    if (error) {
      alert(error.message || 'No se pudo crear el banco. Comprueba que SQL v5 esté ejecutado en Supabase.');
      return;
    }

    setNewBankTitle('');
    setNewBankSubject('');
    setNewBankDesc('');
    setShowNewBankForm(false);
    onBanksChanged();
    if (data?.id) setSelectedBankId(data.id);
  };

  const handleDeleteBank = async (bank: EdukardQuestionBank, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`¿Eliminar el banco «${bank.title}» y todas sus preguntas?`)) return;
    await supabase.from('edukard_question_banks').delete().eq('id', bank.id);
    if (selectedBankId === bank.id) setSelectedBankId(null);
    onBanksChanged();
  };

  const handleAddManualQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBankId || !qText.trim()) return;
    const cleanOpts = qOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanOpts.length < 2) {
      alert('Introduce al menos 2 opciones de respuesta.');
      return;
    }
    const safeCorrect = Math.max(0, Math.min(cleanOpts.length - 1, qCorrectIdx));
    const { error } = await supabase.from('edukard_questions').insert({
      bank_id: selectedBankId,
      teacher_id: teacherId,
      question: qText.trim(),
      options: cleanOpts,
      correct_index: safeCorrect,
    });
    if (error) {
      alert(error.message || 'Error al guardar la pregunta');
      return;
    }
    setQText('');
    setQOptions(['', '', '', '']);
    setQCorrectIdx(0);
    setShowManualForm(false);
    await loadQuestions(selectedBankId);
    onBanksChanged();
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!selectedBankId) return;
    await supabase.from('edukard_questions').delete().eq('id', questionId);
    await loadQuestions(selectedBankId);
    onBanksChanged();
  };

  const handleSaveBankEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBankId || !editBankTitle.trim()) return;
    await supabase
      .from('edukard_question_banks')
      .update({
        title: editBankTitle.trim(),
        subject: editBankSubject.trim(),
      })
      .eq('id', selectedBankId);
    setEditingBank(false);
    onBanksChanged();
  };

  const handleSaveQuestionEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBankId || !editingQId || !editQText.trim()) return;
    const cleanOpts = editQOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanOpts.length < 2) {
      alert('Introduce al menos 2 opciones de respuesta.');
      return;
    }
    const safeCorrect = Math.max(0, Math.min(cleanOpts.length - 1, editQCorrectIdx));
    await supabase
      .from('edukard_questions')
      .update({
        question: editQText.trim(),
        options: cleanOpts,
        correct_index: safeCorrect,
      })
      .eq('id', editingQId);
    setEditingQId(null);
    await loadQuestions(selectedBankId);
  };

  const aiPrompt = useMemo(() => {
    const bankLabel = selectedBank?.title || '[TEMA]';
    const subjLabel = selectedBank?.subject || '[ASIGNATURA / CURSO]';
    const notesBlock = aiNotes.trim()
      ? `\nAPUNTES / CONTENIDO DE REFERENCIA:\n"""\n${aiNotes.trim()}\n"""\n`
      : '';

    return `Actúa como un docente experto.
Crea ${aiCount} preguntas tipo test rápidas (Preguntas Flash) sobre "${bankLabel}" (${subjLabel}) para Magrana Edukard.
${notesBlock}
REGLAS ESTRICTAS:
1. Devuelve EXCLUSIVAMENTE un array JSON válido (sin texto antes ni después).
2. Cada objeto del array debe tener exactamente esta estructura:
{
  "question": "Enunciado claro y conciso de la pregunta (máx 160 caracteres)",
  "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
  "correct_index": 0
}
3. "correct_index" es un número del 0 al 3 indicando la opción correcta. Varía la posición correcta entre 0, 1, 2 y 3.`;
  }, [selectedBank, aiCount, aiNotes]);

  const parseQuestionsJson = (rawText: string): { drafts: QuestionDraft[]; error: string | null } => {
    const trimmed = rawText.trim();
    if (!trimmed) return { drafts: [], error: null };
    try {
      const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
      let candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
      const firstBracket = candidate.indexOf('[');
      const firstBrace = candidate.indexOf('{');
      let startIdx = -1;
      let endIdx = -1;
      if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
        startIdx = firstBracket;
        endIdx = candidate.lastIndexOf(']');
      } else if (firstBrace !== -1) {
        startIdx = firstBrace;
        endIdx = candidate.lastIndexOf('}');
      }
      if (startIdx !== -1 && endIdx > startIdx) {
        candidate = candidate.slice(startIdx, endIdx + 1);
      }
      candidate = candidate.replace(/,\s*([}\]])/g, '$1');

      const parsed = JSON.parse(candidate);
      let arr: any[] | null = null;
      if (Array.isArray(parsed)) {
        arr = parsed;
      } else if (parsed && typeof parsed === 'object') {
        arr =
          (Array.isArray(parsed.questions) && parsed.questions) ||
          (Array.isArray(parsed.preguntas) && parsed.preguntas) ||
          (Object.values(parsed).find((v) => Array.isArray(v)) as any[] | undefined) ||
          null;
      }
      if (!arr || arr.length === 0) {
        return { drafts: [], error: 'El JSON debe contener una lista ([...]) con al menos 1 pregunta.' };
      }

      const drafts: QuestionDraft[] = arr
        .map((item: any) => {
          const q = String(item.question || item.pregunta || item.enunciado || '').trim();
          const rawOpts = item.options || item.opciones || item.answers;
          const opts =
            Array.isArray(rawOpts) && rawOpts.length >= 2
              ? rawOpts.slice(0, 4).map(String)
              : ['Verdadero', 'Falso'];
          const cIdx = Math.max(
            0,
            Math.min(opts.length - 1, Number(item.correct_index ?? item.correctIndex ?? item.correcta ?? 0) || 0)
          );
          return { question: q, options: opts, correct_index: cIdx };
        })
        .filter((d) => d.question.length > 0);

      if (drafts.length === 0) {
        return { drafts: [], error: 'No se encontraron preguntas válidas con el campo "question".' };
      }
      return { drafts, error: null };
    } catch {
      return { drafts: [], error: 'JSON no válido o incompleto. Copia todo el bloque [...] de la IA.' };
    }
  };

  const handleJsonChange = (val: string) => {
    setJsonInput(val);
    const { drafts, error } = parseQuestionsJson(val);
    setParsedDrafts(drafts);
    setParseError(error);
  };

  const handleImportAiQuestions = async () => {
    if (!selectedBankId || parsedDrafts.length === 0) return;
    setImporting(true);
    try {
      const rows = parsedDrafts.map((d) => ({
        bank_id: selectedBankId,
        teacher_id: teacherId,
        question: d.question,
        options: d.options,
        correct_index: d.correct_index,
      }));
      const { error } = await supabase.from('edukard_questions').insert(rows);
      if (error) {
        setParseError(error.message || 'Error al importar las preguntas');
        return;
      }
      setJsonInput('');
      setParsedDrafts([]);
      setParseError(null);
      setShowAiImport(false);
      await loadQuestions(selectedBankId);
      onBanksChanged();
    } finally {
      setImporting(false);
    }
  };

  // Vista 1: Listado de bancos
  if (!selectedBank) {
    return (
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Banco de Preguntas
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Organiza tus Preguntas Flash por temas o trimestres y elige dentro de cada gamificación qué bancos están activos.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <HelpGuideButton
              title="Banco de Preguntas Flash"
              subtitle="Preguntas independientes de las cartas."
              items={[
                {
                  label: '1. Crea bancos por tema',
                  description: 'Por ejemplo: «Tema 1: La Célula», «Tema 2: Genética» o «1º Trimestre».',
                },
                {
                  label: '2. Añade preguntas manuales o con IA',
                  description: 'Entra en un banco y añade preguntas una a una o importa 20 de golpe con IA.',
                },
                {
                  label: '3. Activa los bancos en tu gamificación',
                  description: 'Dentro de cada gamificación → «❓ Preguntas Flash», marca qué bancos entran en juego en cada trimestre.',
                },
              ]}
            />
            <button
              type="button"
              onClick={() => setShowNewBankForm((p) => !p)}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Banco</span>
            </button>
          </div>
        </div>

        {showNewBankForm && (
          <form
            onSubmit={handleCreateBank}
            className="magrana-card rounded-2xl p-5 space-y-3 border-2 border-amber-500/40 animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Crear nuevo banco de preguntas
              </span>
              <button
                type="button"
                onClick={() => setShowNewBankForm(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  Nombre del banco / Tema *
                </label>
                <input
                  type="text"
                  required
                  value={newBankTitle}
                  onChange={(e) => setNewBankTitle(e.target.value)}
                  placeholder="Ej. Tema 1 · La Célula"
                  className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-semibold"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  Asignatura / Curso
                </label>
                <input
                  type="text"
                  value={newBankSubject}
                  onChange={(e) => setNewBankSubject(e.target.value)}
                  placeholder="Ej. Biología 4º ESO"
                  className="w-full px-3 py-2 rounded-xl magrana-input text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Crear banco
                </button>
              </div>
            </div>
          </form>
        )}

        {banks.length === 0 ? (
          <div className="magrana-card rounded-2xl p-12 text-center space-y-3">
            <HelpCircle className="w-10 h-10 text-amber-500/70 mx-auto" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Todavía no has creado ningún banco de preguntas.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Crea bancos por tema (Tema 1, Tema 2, Tema 3...) para que tus alumnos respondan Preguntas Flash del temario que estés dando en cada trimestre.
            </p>
            <button
              type="button"
              onClick={() => setShowNewBankForm(true)}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear mi primer banco</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {banks.map((bank) => {
              const count = questionCounts[bank.id] || 0;
              return (
                <div
                  key={bank.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedBankId(bank.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBankId(bank.id);
                    }
                  }}
                  className="magrana-card rounded-2xl p-5 text-left hover:border-amber-500/60 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-black text-slate-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                        {bank.title}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteBank(bank, e)}
                        title="Eliminar banco"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {bank.subject && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {bank.subject}
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                          count > 0
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        ❓ {count} {count === 1 ? 'pregunta' : 'preguntas'}
                      </span>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-xs font-extrabold text-amber-700 dark:text-amber-400">
                    <span>Gestionar preguntas</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Vista 2: Interior de un banco de preguntas
  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedBankId(null);
            setShowAiImport(false);
            setShowManualForm(false);
          }}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1B273B] border border-slate-200 dark:border-slate-700 hover:border-amber-500/50 text-slate-700 dark:text-slate-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver a Bancos de Preguntas</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowAiImport((p) => !p);
              setShowManualForm(false);
            }}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Importar con IA</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowManualForm((p) => !p);
              setShowAiImport(false);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Añadir pregunta</span>
          </button>
        </div>
      </div>

      {/* Cabecera del banco (con edición inline) */}
      <div className="magrana-card rounded-2xl px-5 py-4">
        {editingBank ? (
          <form onSubmit={handleSaveBankEdit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <input
              type="text"
              required
              value={editBankTitle}
              onChange={(e) => setEditBankTitle(e.target.value)}
              placeholder="Nombre del banco"
              className="sm:col-span-5 px-3 py-2 rounded-xl magrana-input text-xs font-bold"
            />
            <input
              type="text"
              value={editBankSubject}
              onChange={(e) => setEditBankSubject(e.target.value)}
              placeholder="Asignatura / Curso"
              className="sm:col-span-4 px-3 py-2 rounded-xl magrana-input text-xs"
            />
            <div className="sm:col-span-3 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingBank(false)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">{selectedBank.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {selectedBank.subject || 'General'} · {questions.length}{' '}
                {questions.length === 1 ? 'pregunta' : 'preguntas'} en este banco
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditBankTitle(selectedBank.title);
                setEditBankSubject(selectedBank.subject || '');
                setEditingBank(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar banco</span>
            </button>
          </div>
        )}
      </div>

      {/* Formulario importar con IA */}
      {showAiImport && (
        <div className="magrana-card rounded-2xl p-5 space-y-4 border-2 border-amber-500/40 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Generar e importar Preguntas Flash con IA
            </span>
            <button
              type="button"
              onClick={() => setShowAiImport(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Pega tus apuntes o puntos clave del tema (opcional)
              </label>
              <textarea
                rows={2}
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
                placeholder="Pega aquí el resumen del tema para que la IA haga preguntas exactas..."
                className="w-full px-3 py-2 rounded-xl magrana-input text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nº de preguntas
              </label>
              <select
                value={aiCount}
                onChange={(e) => setAiCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-bold"
              >
                <option value={10}>10 preguntas</option>
                <option value={15}>15 preguntas</option>
                <option value={20}>20 preguntas</option>
                <option value={30}>30 preguntas</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl magrana-well p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                Paso 1 · Copia el prompt en ChatGPT o Gemini
              </span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(aiPrompt);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 2000);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPrompt ? '¡Copiado!' : 'Copiar Prompt'}</span>
              </button>
            </div>
            <pre className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap max-h-28 overflow-y-auto">
              {aiPrompt}
            </pre>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
              Paso 2 · Pega aquí el JSON devuelto por la IA (se detecta automáticamente)
            </label>
            <textarea
              rows={4}
              value={jsonInput}
              onChange={(e) => handleJsonChange(e.target.value)}
              placeholder='[ { "question": "...", "options": ["A", "B", "C", "D"], "correct_index": 0 } ]'
              className="w-full px-3 py-2 rounded-xl magrana-input font-mono text-xs"
            />
            {parseError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-200 font-semibold">
                ⚠️ {parseError}
              </div>
            )}
            {parsedDrafts.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35">
                <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  ✅ {parsedDrafts.length} preguntas detectadas y listas para importar
                </span>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleImportAiQuestions}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  {importing ? 'Importando...' : `Guardar ${parsedDrafts.length} preguntas`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Formulario añadir pregunta manual */}
      {showManualForm && (
        <form
          onSubmit={handleAddManualQuestion}
          className="magrana-card rounded-2xl p-5 space-y-3 border-2 border-slate-400/40 animate-fade-in"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Añadir pregunta manualmente
            </span>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <input
            type="text"
            required
            value={qText}
            onChange={(e) => setQText(e.target.value)}
            placeholder="Enunciado de la pregunta..."
            className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-xs font-semibold"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {qOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="manual_correct"
                  checked={qCorrectIdx === idx}
                  onChange={() => setQCorrectIdx(idx)}
                  className="w-4 h-4 accent-emerald-600 shrink-0 cursor-pointer"
                  title="Marcar como respuesta correcta"
                />
                <input
                  type="text"
                  required={idx < 2}
                  value={opt}
                  onChange={(e) => {
                    const next = [...qOptions];
                    next[idx] = e.target.value;
                    setQOptions(next);
                  }}
                  placeholder={`Opción ${String.fromCharCode(65 + idx)}${idx < 2 ? ' *' : ''}`}
                  className="flex-1 px-3 py-2 rounded-xl magrana-input text-xs"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Marca el círculo de la respuesta correcta.
            </span>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Guardar pregunta
            </button>
          </div>
        </form>
      )}

      {/* Listado de preguntas del banco */}
      <div className="magrana-card rounded-2xl p-5 space-y-3">
        {loadingQuestions ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">Cargando preguntas...</p>
        ) : questions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
            Este banco todavía no tiene preguntas. Pulsa <strong>Importar con IA</strong> o <strong>Añadir pregunta</strong> arriba.
          </p>
        ) : (
          <div className="space-y-2.5">
            {questions.map((q, i) => (
              <div key={q.id} className="p-3.5 rounded-xl magrana-well space-y-2">
                {editingQId === q.id ? (
                  <form onSubmit={handleSaveQuestionEdit} className="space-y-2.5">
                    <input
                      type="text"
                      required
                      value={editQText}
                      onChange={(e) => setEditQText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl magrana-input text-xs font-bold"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {editQOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`edit_q_correct_${q.id}`}
                            checked={editQCorrectIdx === idx}
                            onChange={() => setEditQCorrectIdx(idx)}
                            className="w-4 h-4 accent-emerald-600 shrink-0 cursor-pointer"
                          />
                          <input
                            type="text"
                            required={idx < 2}
                            value={opt}
                            onChange={(e) => {
                              const next = [...editQOptions];
                              next[idx] = e.target.value;
                              setEditQOptions(next);
                            }}
                            placeholder={`Opción ${String.fromCharCode(65 + idx)}`}
                            className="flex-1 px-2.5 py-1.5 rounded-lg magrana-input text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingQId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Guardar pregunta
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                        {i + 1}. {q.question}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQId(q.id);
                            setEditQText(q.question);
                            const opts = Array.isArray(q.options) ? [...q.options] : [];
                            while (opts.length < 4) opts.push('');
                            setEditQOptions(opts.slice(0, 4));
                            setEditQCorrectIdx(q.correct_index || 0);
                          }}
                          title="Editar pregunta"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-500/10 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          title="Eliminar pregunta"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(q.options || []).map((opt, idx) => (
                        <div
                          key={idx}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                            idx === q.correct_index
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                              : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
                          {idx === q.correct_index ? ' ✓' : ''}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
