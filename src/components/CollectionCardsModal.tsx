import React, { useState, useEffect, useCallback } from 'react';
import { X, Plus, Trash2, Edit3, Check, Download } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { type CardRarity, type EdukardCard, type EdukardCollection } from '../types/edukard';
import CardVisual from './CardVisual';
import CardImageInput from './CardImageInput';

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
  common: '#8D6E63',
  rare: '#4A90D9',
  epic: '#9B59B6',
  legendary: '#FFD700',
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

  const [fIcon, setFIcon] = useState('📘');
  const [fTitle, setFTitle] = useState('');
  const [fSummary, setFSummary] = useState('');
  const [fRarity, setFRarity] = useState<CardRarity>('common');
  const [fImageUrl, setFImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit collection metadata (CRUD)
  const [editingColMeta, setEditingColMeta] = useState(false);
  const [colTitle, setColTitle] = useState(collection.title);
  const [colSubject, setColSubject] = useState(collection.subject || '');
  const [colDesc, setColDesc] = useState(collection.description || '');
  const [colPublic, setColPublic] = useState(collection.is_public);
  const [savingColMeta, setSavingColMeta] = useState(false);

  const handleSaveColMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colTitle.trim()) return;
    setSavingColMeta(true);
    try {
      await supabase
        .from('edukard_collections')
        .update({
          title: colTitle.trim(),
          subject: colSubject.trim(),
          description: colDesc.trim(),
          is_public: colPublic,
        })
        .eq('id', collection.id);
      setEditingColMeta(false);
      onChanged?.();
    } finally {
      setSavingColMeta(false);
    }
  };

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
    setFImageUrl(card.image_url || '');
  };

  const startNew = () => {
    setEditingId(null);
    setShowNewForm(true);
    setFIcon('📘');
    setFTitle('');
    setFSummary('');
    setFRarity('common');
    setFImageUrl('');
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: fTitle.trim(),
        summary: fSummary.trim(),
        icon: fIcon.trim() || '📘',
        rarity: fRarity,
        color: COLOR_BY_RARITY[fRarity],
        image_url: fImageUrl.trim() || null,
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
          flash_question: null,
          flash_options: [],
          flash_correct_index: 0,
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
    <form
      onSubmit={handleSaveCard}
      className="p-4 rounded-xl magrana-well border-2 border-amber-500/40 space-y-2.5"
    >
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
        placeholder="Descripción breve del concepto..."
        className="w-full px-3 py-2 rounded-lg magrana-input text-xs"
      />
      <CardImageInput
        value={fImageUrl}
        onChange={setFImageUrl}
        cardTitle={fTitle}
        cardSummary={fSummary}
      />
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
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl magrana-modal overflow-hidden"
      >
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 space-y-3">
          {editingColMeta ? (
            <form onSubmit={handleSaveColMeta} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={colTitle}
                  onChange={(e) => setColTitle(e.target.value)}
                  placeholder="Nombre de la colección"
                  className="px-3 py-2 rounded-lg magrana-input text-xs font-bold"
                />
                <input
                  type="text"
                  value={colSubject}
                  onChange={(e) => setColSubject(e.target.value)}
                  placeholder="Asignatura / Curso"
                  className="px-3 py-2 rounded-lg magrana-input text-xs"
                />
              </div>
              <input
                type="text"
                value={colDesc}
                onChange={(e) => setColDesc(e.target.value)}
                placeholder="Descripción de la colección"
                className="w-full px-3 py-2 rounded-lg magrana-input text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={colPublic}
                    onChange={(e) => setColPublic(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span>🌍 Pública en Comunidad</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingColMeta(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingColMeta}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {savingColMeta ? 'Guardando...' : 'Guardar colección'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {colSubject || 'Colección de temario'} · {cards.length} cartas
                </span>
                <h3 className="text-lg font-black text-slate-900 dark:text-white truncate">{colTitle}</h3>
                {colDesc && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{colDesc}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingColMeta(true)}
                      className="px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      title="Editar nombre, asignatura o descripción de la colección"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar colección</span>
                    </button>
                    <button
                      type="button"
                      onClick={startNew}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nueva carta</span>
                    </button>
                  </>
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
          )}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Cargando cartas...</div>
          ) : cards.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">Esta colección no tiene cartas todavía.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-6 items-stretch">
              {cards.map((card) => (
                <div key={card.id} className="flex flex-col gap-2 h-full">
                  <div className="flex-1 min-h-0">
                    <CardVisual card={card} compact />
                  </div>
                  {!readOnly && (
                    <div className="relative z-10 flex items-center justify-center gap-1.5 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => startEdit(card)}
                        className="px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCard(card.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                        title="Eliminar carta"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal flotante centrado para Editar / Crear carta sin perder el scroll */}
      {(showNewForm || editingId) && (() => {
        const previewDraft: EdukardCard = {
          id: editingId || 'new-card-preview',
          teacher_id: teacherId,
          collection_id: collection.id,
          room_id: null,
          kind: 'study',
          title: fTitle.trim() || 'Título del concepto',
          summary: fSummary.trim() || 'Descripción breve del concepto...',
          rarity: fRarity,
          icon: fIcon.trim() || '📘',
          color: COLOR_BY_RARITY[fRarity],
          image_url: fImageUrl.trim() || null,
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
          <div
            onClick={() => {
              setEditingId(null);
              setShowNewForm(false);
            }}
            className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl magrana-modal p-5 space-y-4 shadow-2xl animate-fade-in"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
                <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {editingId ? 'Editar carta de temario' : 'Nueva carta de temario'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setShowNewForm(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-8">
                  {renderForm(editingId ? 'Guardar cambios' : 'Añadir carta')}
                </div>
                <div className="md:col-span-4 max-w-[200px] w-full mx-auto">
                  <div className="text-[10px] font-black uppercase tracking-wider text-center text-slate-500 dark:text-slate-400 mb-1.5">
                    Vista previa TCG
                  </div>
                  <CardVisual card={previewDraft} compact />
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
