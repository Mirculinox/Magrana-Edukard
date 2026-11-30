import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Sparkles, Copy, Check, X, Upload, RotateCcw } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { type CardRarity, type EdukardCard } from '../types/edukard';
import { HelpGuideButton } from './HelpGuideButton';
import CardVisual from './CardVisual';
import CardImageInput from './CardImageInput';

interface AiCardDraft {
  title: string;
  summary: string;
  rarity: CardRarity;
  icon: string;
  color: string;
  image_url: string | null;
  image_prompt?: string;
  flash_question: string;
  flash_options: string[];
  flash_correct_index: number;
}

interface AiCollectionModalProps {
  teacherId: string;
  authorName?: string;
  onClose: () => void;
  onCreated: () => void;
}

const DRAFT_KEY = 'edukard_draft_ai_collection_v1';

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AiCollectionModal({
  teacherId,
  authorName,
  onClose,
  onCreated,
}: AiCollectionModalProps) {
  const initialDraft = useMemo(() => loadDraft(), []);
  const previewRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState<string>(initialDraft?.title || '');
  const [subject, setSubject] = useState<string>(initialDraft?.subject || '');
  const [tagsInput, setTagsInput] = useState<string>(initialDraft?.tagsInput || '');
  const [isPublic, setIsPublic] = useState<boolean>(initialDraft?.isPublic ?? true);
  const [cardCount, setCardCount] = useState<number>(initialDraft?.cardCount || 16);
  const [syllabusText, setSyllabusText] = useState<string>(initialDraft?.syllabusText || '');
  const [copied, setCopied] = useState(false);
  const [copiedBatchImgPrompt, setCopiedBatchImgPrompt] = useState(false);

  const [jsonInput, setJsonInput] = useState<string>(initialDraft?.jsonInput || '');
  const [cardImages, setCardImages] = useState<Record<number, string>>(initialDraft?.cardImages || {});
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedCards, setParsedCards] = useState<AiCardDraft[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const parseCardsFromText = (input: string): { cards: AiCardDraft[]; error: string | null } => {
    const trimmed = input.trim();
    if (!trimmed) {
      return { cards: [], error: null };
    }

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

      const raw = JSON.parse(candidate);
      let arr: any[] | null = null;
      if (Array.isArray(raw)) {
        arr = raw;
      } else if (raw && typeof raw === 'object') {
        arr =
          (Array.isArray(raw.cards) && raw.cards) ||
          (Array.isArray(raw.cartas) && raw.cartas) ||
          (Array.isArray(raw.items) && raw.items) ||
          (Array.isArray(raw.collection) && raw.collection) ||
          (Object.values(raw).find((v) => Array.isArray(v)) as any[] | undefined) ||
          null;
      }

      if (!arr || arr.length === 0) {
        return {
          cards: [],
          error: 'El JSON debe contener una lista (array [...]) con al menos 1 carta.',
        };
      }

      const validRarities: CardRarity[] = ['common', 'rare', 'epic', 'legendary'];
      const normalized: AiCardDraft[] = arr.map((item: any, idx: number) => {
        const rarityRaw = String(item.rarity || item.rareza || 'common').toLowerCase();
        const rarity: CardRarity = validRarities.includes(rarityRaw as CardRarity)
          ? (rarityRaw as CardRarity)
          : 'common';
        const rawOpts = item.flash_options || item.options || item.opciones;
        const opts =
          Array.isArray(rawOpts) && rawOpts.length >= 2
            ? rawOpts.slice(0, 4).map(String)
            : [];
        const correctIdx =
          opts.length > 0
            ? Math.max(0, Math.min(opts.length - 1, Number(item.flash_correct_index ?? item.correct_index ?? 0) || 0))
            : 0;
        const rawImg = typeof item.image_url === 'string' ? item.image_url.trim() : '';
        const resolvedImg =
          rawImg.startsWith('https://') || rawImg.startsWith('data:image/') ? rawImg : null;

        return {
          title: String(item.title || item.titulo || item.name || `Concepto ${idx + 1}`)
            .trim()
            .slice(0, 80),
          summary: String(item.summary || item.resumen || item.description || '')
            .trim()
            .slice(0, 320),
          rarity,
          icon: String(item.icon || item.icono || '📘').trim().slice(0, 4),
          color: String(item.color || '#6366f1').trim(),
          image_url: resolvedImg,
          image_prompt: typeof item.image_prompt === 'string' ? item.image_prompt.trim() : undefined,
          flash_question:
            item.flash_question || item.question || item.pregunta
              ? String(item.flash_question || item.question || item.pregunta).trim()
              : '',
          flash_options: opts,
          flash_correct_index: correctIdx,
        };
      });

      return { cards: normalized, error: null };
    } catch {
      return {
        cards: [],
        error: 'JSON no válido o incompleto. Asegúrate de copiar todo el bloque [...] que devolvió la IA.',
      };
    }
  };

  // Auto-parsear si había borrador guardado
  useEffect(() => {
    if (initialDraft?.jsonInput) {
      const { cards, error } = parseCardsFromText(initialDraft.jsonInput);
      setParsedCards(cards);
      setParseError(error);
    }
  }, []);

  // Autoguardar borrador en localStorage para no perder nada al cerrar el modal
  useEffect(() => {
    try {
      const hasContent = Boolean(title.trim() || subject.trim() || tagsInput.trim() || syllabusText.trim() || jsonInput.trim());
      if (hasContent) {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            title,
            subject,
            tagsInput,
            isPublic,
            cardCount,
            syllabusText,
            jsonInput,
            cardImages,
          })
        );
      }
    } catch {
      // ignore quota errors
    }
  }, [title, subject, tagsInput, isPublic, cardCount, syllabusText, jsonInput, cardImages]);

  const handleClearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setTitle('');
    setSubject('');
    setTagsInput('');
    setIsPublic(true);
    setCardCount(16);
    setSyllabusText('');
    setJsonInput('');
    setCardImages({});
    setParsedCards([]);
    setParseError(null);
  };

  const generatedPrompt = useMemo(() => {
    const topicLabel = title.trim() || '[NOMBRE DEL TEMA]';
    const subjectLabel = subject.trim() || '[ASIGNATURA / NIVEL]';
    const notesBlock = syllabusText.trim()
      ? `\nTEMARIO / APUNTES DE REFERENCIA:\n"""\n${syllabusText.trim()}\n"""\n`
      : '';

    return `Actúa como un experto docente y diseñador de juegos de cartas coleccionables (TCG).
Crea una colección de ${cardCount} cartas coleccionables de temario sobre "${topicLabel}" (${subjectLabel}) para Magrana Edukard.
${notesBlock}
REGLAS ESTRICTAS:
1. Devuelve EXCLUSIVAMENTE un array JSON válido (sin texto antes ni después, sin bloques markdown).
2. Distribución aproximada de rarezas según importancia del concepto:
   - ~55% "common" (conceptos básicos/definiciones)
   - ~25% "rare" (relaciones, procesos o fórmulas)
   - ~15% "epic" (casos aplicados o distinciones complejas)
   - ~5% "legendary" (conceptos clave troncales del tema)
3. Cada objeto del array debe tener exactamente esta estructura:
{
  "title": "Nombre corto del concepto (máx 40 caracteres)",
  "summary": "Descripción clara y concisa del concepto para repasar en 1-2 frases (máx 160 caracteres)",
  "rarity": "common" | "rare" | "epic" | "legendary",
  "icon": "un único emoji representativo",
  "color": "#6366f1"
}
4. IMÁGENES DE LAS CARTAS: En esta primera respuesta entrégame SOLO el array JSON anterior. Después, cuando yo te diga "genera la 1" o "siguiente", usa directamente tu herramienta de generación de imágenes (NO escribas texto ni prompts) para dibujar la ilustración estilo carta TCG de cada carta en orden (formato horizontal 3:2, colores vibrantes, SIN texto ni marcos).`;
  }, [title, subject, cardCount, syllabusText]);

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJsonChange = (val: string) => {
    setJsonInput(val);
    if (!val.trim()) {
      setParsedCards([]);
      setParseError(null);
      return;
    }
    const { cards, error } = parseCardsFromText(val);
    setParsedCards(cards);
    setParseError(error);
  };

  const handleParseJson = () => {
    if (!jsonInput.trim()) {
      setParsedCards([]);
      setParseError('Pega primero el JSON que te devolvió la IA.');
      return;
    }
    const { cards, error } = parseCardsFromText(jsonInput);
    setParsedCards(cards);
    setParseError(error);
    if (cards.length > 0) {
      setTimeout(() => {
        previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleSaveCollection = async () => {
    if (!title.trim()) {
      setParseError('Pon un nombre a la colección antes de guardarla.');
      return;
    }
    if (parsedCards.length === 0) {
      setParseError('Primero pega el JSON de las cartas.');
      return;
    }

    setIsSaving(true);
    setParseError(null);
    try {
      const parsedTags = Array.from(
        new Set(
          tagsInput
            .split(/[\s,;]+/)
            .map((t) => t.trim().replace(/^#+/, '').toLowerCase())
            .filter(Boolean)
        )
      );

      let { data: col, error: colErr } = await supabase
        .from('edukard_collections')
        .insert({
          teacher_id: teacherId,
          title: title.trim(),
          subject: subject.trim(),
          description: `${parsedCards.length} cartas de temario generadas con IA`,
          is_public: isPublic,
          tags: parsedTags,
          author_name: authorName || 'Docente',
        })
        .select()
        .single();

      if (colErr && /column|tags|author_name/i.test(colErr.message || '')) {
        const retry = await supabase
          .from('edukard_collections')
          .insert({
            teacher_id: teacherId,
            title: title.trim(),
            subject: subject.trim(),
            description: `${parsedCards.length} cartas de temario generadas con IA`,
            is_public: isPublic,
          })
          .select()
          .single();
        col = retry.data;
        colErr = retry.error;
      }

      if (colErr || !col) throw colErr || new Error('No se pudo crear la colección');

      const rows = parsedCards.map((c, idx) => ({
        teacher_id: teacherId,
        collection_id: col.id,
        kind: 'study',
        title: c.title,
        summary: c.summary,
        rarity: c.rarity,
        icon: c.icon,
        color: c.color,
        image_url: cardImages[idx] || c.image_url || null,
        flash_question: c.flash_question || null,
        flash_options: c.flash_options,
        flash_correct_index: c.flash_correct_index,
        requirement_type: 'none',
        requirement_count: 0,
        consume_requirements: true,
        requires_teacher_validation: false,
        is_active: true,
      }));

      let { error: cardsErr } = await supabase.from('edukard_cards').insert(rows);
      if (cardsErr && /image_url|column/i.test(cardsErr.message || '')) {
        const retryCards = await supabase
          .from('edukard_cards')
          .insert(rows.map(({ image_url: _iu, ...rest }) => rest));
        cardsErr = retryCards.error;
      }
      if (cardsErr) throw cardsErr;

      localStorage.removeItem(DRAFT_KEY);
      onCreated();
      onClose();
    } catch (err: any) {
      setParseError(err?.message || 'Error guardando la colección en Supabase');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl magrana-modal p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Crear Colección de Temario con IA
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tu borrador se guarda automáticamente si sales del modal. Luego puedes pegar imágenes con Ctrl+V carta a carta.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <HelpGuideButton
              title="Cómo crear cartas e imágenes con IA"
              subtitle="Mismo flujo rápido que en Actimagen."
              items={[
                {
                  label: 'Paso 1 · Copia el prompt del mazo',
                  description: 'Rellena el tema, pega tus apuntes y pulsa «Copiar Prompt» en ChatGPT o Gemini.',
                },
                {
                  label: 'Paso 2 · Pega el JSON',
                  description: 'Al pegar el JSON, las cartas TCG aparecen automáticamente abajo.',
                },
                {
                  label: 'Paso 3 · Imágenes (como en Actimagen)',
                  description: 'En cada carta tienes «Prompt img» para generar su ilustración en ChatGPT/Gemini y luego pegarla aquí con Ctrl+V.',
                },
              ]}
            />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              title="Cerrar (se conserva tu borrador)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Paso 1: Datos + Prompt */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nombre de la colección / Tema *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Tema 3 — Pruebas Diagnósticas"
                className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nº de cartas
              </label>
              <select
                value={cardCount}
                onChange={(e) => setCardCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm focus:outline-none focus:border-amber-500"
              >
                <option value={12}>12 cartas</option>
                <option value={16}>16 cartas (Recomendado)</option>
                <option value={20}>20 cartas</option>
                <option value={30}>30 cartas</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Asignatura / Curso
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ej: Biología 4º ESO / Laboratorio Clínico FP"
                className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Hashtags (separados por espacio o coma)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Ej: #biologia #4eso #celula"
                className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl magrana-well cursor-pointer">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                🌍 Colección pública en la Comunidad Magrana
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Otros docentes podrán encontrarla por hashtag y clonarla. Puedes desactivarlo cuando quieras.
              </div>
            </div>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="w-4 h-4 accent-amber-600 shrink-0"
            />
          </label>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Pega tu temario o apuntes (opcional, pero mejora muchísimo las cartas)
            </label>
            <textarea
              rows={3}
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              placeholder="Pega aquí definiciones, puntos clave o resumen del tema..."
              className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-xs focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="rounded-xl magrana-well p-4 space-y-2 border-amber-500/30">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                Paso 1 · Copia este prompt en ChatGPT o Gemini
              </span>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '¡Copiado!' : 'Copiar Prompt'}</span>
              </button>
            </div>
            <pre className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap max-h-36 overflow-y-auto leading-relaxed">
              {generatedPrompt}
            </pre>
          </div>
        </div>

        {/* Paso 2: Pegar JSON */}
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Paso 2 · Pega aquí la respuesta JSON de la IA
            </span>
            <button
              type="button"
              onClick={handleParseJson}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Previsualizar cartas</span>
            </button>
          </div>
          <textarea
            rows={4}
            value={jsonInput}
            onChange={(e) => handleJsonChange(e.target.value)}
            placeholder='[ { "title": "...", "summary": "...", "rarity": "common", ... } ]'
            className="w-full px-3.5 py-2.5 rounded-xl magrana-input font-mono text-xs focus:outline-none focus:border-emerald-500"
          />

          {parseError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-200 font-semibold">
              ⚠️ {parseError}
            </div>
          )}

          {parsedCards.length > 0 && (
            <div ref={previewRef} className="space-y-3 pt-1">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    ✅ {parsedCards.length} cartas TCG listas · Paso 3 (opcional): genera y pega sus imágenes con Ctrl+V
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Pulsa <strong>«Generar img»</strong> en una carta (o usa el modo secuencia para generarlas una tras otra diciendo «siguiente») y pega la imagen con <strong>Ctrl+V</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const listText = parsedCards
                      .map((c, i) => `${i + 1}. ${c.title} — ${c.summary}`)
                      .join('\n');
                    const batchPrompt = `Ahora vamos a generar las imágenes REALES de estas cartas coleccionables usando tu herramienta de generación de imágenes (NO me escribas prompts de texto ni JSON, dibuja directamente la imagen).
Estilo para todas: ilustración artística estilo carta TCG (como Hearthstone o Magic), formato horizontal 3:2, colores vibrantes, SIN texto, SIN letras y SIN marcos.

Lista de cartas:
${listText}

EMPIEZA GENERANDO AHORA MISMO la imagen #1 (${parsedCards[0]?.title}). Cuando te diga "siguiente", genera la #2, y así sucesivamente.`;
                    await navigator.clipboard.writeText(batchPrompt);
                    setCopiedBatchImgPrompt(true);
                    setTimeout(() => setCopiedBatchImgPrompt(false), 2500);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                >
                  {copiedBatchImgPrompt ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{copiedBatchImgPrompt ? '¡Orden copiada!' : 'Generar todas en secuencia'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[420px] overflow-y-auto pr-1">
                {parsedCards.map((c, idx) => {
                  const previewCard: EdukardCard = {
                    id: `draft-${idx}`,
                    teacher_id: teacherId,
                    collection_id: null,
                    room_id: null,
                    kind: 'study',
                    title: c.title,
                    summary: c.summary,
                    rarity: c.rarity,
                    icon: c.icon,
                    color: c.color,
                    image_url: cardImages[idx] || c.image_url || null,
                    flash_question: null,
                    flash_options: [],
                    flash_correct_index: 0,
                    requirement_type: 'none',
                    requirement_card_id: null,
                    requirement_rarity: null,
                    requirement_count: 0,
                    consume_requirements: true,
                    requires_teacher_validation: false,
                    is_active: true,
                  };
                  return (
                    <div key={idx} className="space-y-2 p-2.5 rounded-xl magrana-well">
                      <div className="max-w-[200px] mx-auto">
                        <CardVisual card={previewCard} compact />
                      </div>
                      <CardImageInput
                        compact
                        value={cardImages[idx] || c.image_url || ''}
                        onChange={(url) =>
                          setCardImages((prev) => ({
                            ...prev,
                            [idx]: url,
                          }))
                        }
                        cardTitle={c.title}
                        cardSummary={c.summary}
                        customImagePrompt={c.image_prompt}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={handleClearDraft}
            className="px-3 py-2 rounded-xl text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            title="Vaciar formulario y borrar borrador"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpiar borrador</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cerrar (guardar borrador)
            </button>
            <button
              type="button"
              disabled={isSaving || parsedCards.length === 0}
              onClick={handleSaveCollection}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer shadow-sm"
            >
              {isSaving ? 'Guardando...' : `Guardar colección (${parsedCards.length} cartas)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
