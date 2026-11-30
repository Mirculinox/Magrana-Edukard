import React, { useState, useEffect, useCallback } from 'react';
import { X, Plus, Trash2, Edit3, Check, Download } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { RARITY_META, type CardRarity, type EdukardCard, type EdukardCollection } from '../types/edukard';

interface CollectionCardsModalProps {
  collection: EdukardCollection;
  teacherId: string;
  readOnly?: boolean;
  onClose: () => void;
  onChanged?: () => void;
  onCloneClick?: (col: EdukardCollection) => void;
  cloning?: boolean;
}

const COLOR_BY_RARITY: Record<CardRarity, string> = {
  common: '#64748b',
  rare: '#0284c7',
  epic: '#9333ea',
  legendary: '#d97706',
};

export default function CollectionCardsModal({
  collection,
  teacherId,
  readOnly = false,
  onClose,
  onChanged,
  onCloneClick,
  cloning = false,
}: CollectionCardsModalProps) {
  const [cards, setCards] = useState<EdukardCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  // Edit / New card form state
  const [fIcon, setFIcon] = useState('📘');
  const [fTitle, setFTitle] = useState('');
  const [fSummary, setFSummary] = useState('');
  const [fRarity, setFRarity] = useState<CardRarity>('common');
  const [fQuestion, setFQuestion] = useState('');
  const [fOptions, setFOptions] = useState<string[]>(['', '', '', '']);
  const [fCorrectIdx, setFCorrectIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('edukard_cards')
        .select('*')
        .eq('collection_id', collection.id)
        .eq('kind', 'study')
        .order('created_at', { ascending: true });
      setCards((data || []) as EdukardCard[]);
    } finally {
      setLoading(false);
    }
  }, [collection.id]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const startEdit = (card: EdukardCard) => {
    setShowNewForm(false);
    setEditingId(card.id);
    setFIcon(card.icon || '📘');
    setFTitle(card.title || '');
    setFSummary(card.summary || '');
    setFRarity(card.rarity || 'common');
    setFQuestion(card.flash_question || '');
    const opts = Array.isArray(card.flash_options) ? [...card.flash_options] : [];
    while (opts.length < 4) opts.push('');
    setFOptions(opts.slice(0, 4));
    setFCorrectIdx(card.flash_correct_index || 0);
  };

  const startNew = () => {
    setEditingId(null);
    setShowNewForm(true);
    setFIcon('📘');
    setFTitle('');
    setFSummary('');
    setFRarity('common');
    setFQuestion('');
    setFOptions(['', '', '', '']);
    setFCorrectIdx(0);
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    setSaving(true);
    try {
      const cleanOpts = fOptions.map((o) => o.trim()).filter(Boolean);
      const safeCorrect = Math.max(0, Math.min(Math.max(0, cleanOpts.length - 1), fCorrectIdx));
      const payload = {
        title: fTitle.trim(),
        summary: fSummary.trim(),
        icon: fIcon.trim() || '📘',
        rarity: fRarity,
        color: COLOR_BY_RARITY[fRarity],
        flash_question: fQuestion.trim() || null,
        flash_options: cleanOpts.length >= 2 ? cleanOpts : ['Verdadero', 'Falso'],
        flash_correct_index: cleanOpts.length >= 2 ? safeCorrect : 0,
      };

      if (editingId) {
        await supabase.from('edukard_cards').update(payload).eq('id', editingId);
        setEditingId(null);
      } else {
        await supabase.from('edukard_cards').insert({
          ...payload,
          teacher_id: teacherId,
          collection_id: collection.id,
          kind: 'study',
          requirement_type: 'none',
          requirement_count: 0,
          consume_requirements: true,
          requires_teacher_validation: false,
          is_active: true,
        });
        setShowNewForm(false);
      }
      await loadCards();
      onChanged?.();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!window.confirm('¿Eliminar esta carta de la colección?')) return;
    await supabase.from('edukard_cards').delete().eq('id', cardId);
    await loadCards();
    onChanged?.();
  };

  const renderForm = (submitLabel: string) => (
    <form onSubmit={handleSaveCard} className="p-4 rounded-xl magrana-well border-2 border-amber-500/40 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          type="text"
          maxLength={4}
          value={fIcon}
          onChange={(e) => setFIcon(e.target.value)}
          placeholder="📘"
          className="sm:col-span-2 px-2.5 py-2 rounded-lg magrana-input text-center text-base"
        />
        <input
          type="text"
          required
          value={fTitle}
          onChange={(e) => setFTitle(e.target.value)}
          placeholder="Título del concepto"
          className="sm:col-span-6 px-3 py-2 rounded-lg magrana-input text-xs font-bold"
        />
        <select
          value={fRarity}
          onChange={(e) => setFRarity(e.target.value as CardRarity)}
          className="sm:col-span-4 px-2.5 py-2 rounded-lg magrana-input text-xs font-semibold"
        >
          <option value="common">Común</option>
          <option value="rare">Rara</option>
          <option value="epic">Épica</option>
          <option value="legendary">Legendaria</option>
        </select>
      </div>
      <textarea
        rows={2}
        value={fSummary}
        onChange={(e) => setFSummary(e.target.value)}
        placeholder="Resumen para repasar..."
        className="w-full px-3 py-2 rounded-lg magrana-input text-xs"
      />
      <input
        type="text"
        value={fQuestion}
        onChange={(e) => setFQuestion(e.target.value)}
        placeholder="Pregunta Flash (reverso de la carta)"
        className="w-full px-3 py-2 rounded-lg magrana-input text-xs font-semibold"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {fOptions.map((opt, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <input
              type="radio"
              name="flash_correct"
              checked={fCorrectIdx === idx}
              onChange={() => setFCorrectIdx(idx)}
              title="Marcar como respuesta correcta"
              className="accent-emerald-600 cursor-pointer shrink-0"
            />
            <input
              type="text"
              value={opt}
              onChange={(e) => {
                const next = [...fOptions];
                next[idx] = e.target.value;
                setFOptions(next);
              }}
              placeholder={`Opción ${idx + 1}${fCorrectIdx === idx ? ' (correcta)' : ''}`}
              className="flex-1 px-2.5 py-1.5 rounded-lg magrana-input text-xs"
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setShowNewForm(false);
          }}
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{saving ? 'Guardando...' : submitLabel}</span>
        </button>
      </div>
    </form>
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl magrana-modal overflow-hidden"
      >
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {collection.subject || 'Colección de temario'} · {cards.length} cartas
            </span>
            <h3 className="text-lg font-black text-slate-900 dark:text-white truncate">{collection.title}</h3>
            {collection.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{collection.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={startNew}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva carta</span>
              </button>
            )}
            {readOnly && onCloneClick && collection.teacher_id !== teacherId && (
              <button
                type="button"
                disabled={cloning}
                onClick={() => onCloneClick(collection)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{cloning ? 'Clonando...' : 'Clonar colección'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {showNewForm && renderForm('Añadir carta')}

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Cargando cartas...</div>
          ) : cards.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">Esta colección no tiene cartas todavía.</div>
          ) : (
            cards.map((card) => (
              <div key={card.id}>
                {editingId === card.id ? (
                  renderForm('Guardar cambios')
                ) : (
                  <div className="p-3.5 rounded-xl magrana-well space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="text-xl shrink-0">{card.icon}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-slate-900 dark:text-white">{card.title}</span>
                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${RARITY_META[card.rarity].badge}`}>
                              {RARITY_META[card.rarity].label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{card.summary}</p>
                        </div>
                      </div>
                      {!readOnly && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(card)}
                            className="p-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 cursor-pointer"
                            title="Editar carta"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCard(card.id)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                            title="Eliminar carta"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    {card.flash_question && (
                      <div className="text-[11px] bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 rounded-lg px-3 py-2 space-y-1">
                        <div className="font-bold text-indigo-700 dark:text-indigo-300">⚡ {card.flash_question}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(card.flash_options || []).map((opt, idx) => (
                            <span
                              key={idx}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                idx === card.flash_correct_index
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {idx === card.flash_correct_index ? '✓ ' : ''}
                              {opt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
