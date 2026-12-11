import { Sparkles, Search, X, BookOpen, Hash, Eye, Globe, Lock, Trash2 } from 'lucide-react';
import { HelpGuideButton } from './HelpGuideButton';
import type { EdukardCollection } from '../types/edukard';

interface EdukardCollectionsTabProps {
  collections: EdukardCollection[];
  collectionCardCounts: Record<string, number>;
  collectionSearch: string;
  onCollectionSearchChange: (value: string) => void;
  editingTagsColId: string | null;
  editingTagsValue: string;
  onEditingTagsValueChange: (value: string) => void;
  onStartEditTags: (colId: string, initialValue: string) => void;
  onSaveCollectionTags: (colId: string) => void;
  onOpenAiModal: () => void;
  onInspectCollection: (col: EdukardCollection) => void;
  onToggleCollectionPublic: (col: EdukardCollection) => void;
  onDeleteCollection: (colId: string) => void;
}

export function EdukardCollectionsTab({
  collections,
  collectionCardCounts,
  collectionSearch,
  onCollectionSearchChange,
  editingTagsColId,
  editingTagsValue,
  onEditingTagsValueChange,
  onStartEditTags,
  onSaveCollectionTags,
  onOpenAiModal,
  onInspectCollection,
  onToggleCollectionPublic,
  onDeleteCollection,
}: EdukardCollectionsTabProps) {
  const filteredCollections = collections.filter((col) => {
    const q = collectionSearch.trim().toLowerCase();
    if (!q) return true;
    const tagsStr = Array.isArray(col.tags) ? col.tags.join(' ') : '';
    return (
      col.title.toLowerCase().includes(q) ||
      (col.subject || '').toLowerCase().includes(q) ||
      (col.description || '').toLowerCase().includes(q) ||
      tagsStr.toLowerCase().includes(q)
    );
  });

  return (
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
                description:
                  'Pega un tema o resumen de tus apuntes y Edukard genera un prompt listo para crear 15–30 cartas con preguntas flash.',
              },
              {
                label: 'Reutilizables',
                description:
                  'Una misma colección puede activarse en varias gamificaciones distintas a la vez.',
              },
              {
                label: 'Sin mezclar exámenes',
                description:
                  'Las preguntas flash salen únicamente de estas cartas de estudio, nunca de tu banco de Magrana Exámenes.',
              },
            ]}
          />
          <button
            type="button"
            onClick={onOpenAiModal}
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
            onChange={(e) => onCollectionSearchChange(e.target.value)}
            placeholder="Buscar colección por título, asignatura o #hashtag..."
            className="magrana-input w-full pl-10 pr-8 py-2.5 rounded-xl text-xs font-medium"
          />
          {collectionSearch && (
            <button
              type="button"
              onClick={() => onCollectionSearchChange('')}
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
          {filteredCollections.map((col) => {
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

                  {isEditingTags ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={editingTagsValue}
                        onChange={(e) => onEditingTagsValueChange(e.target.value)}
                        placeholder="#biologia #4eso"
                        className="flex-1 px-2.5 py-1 rounded-lg magrana-input text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => onSaveCollectionTags(col.id)}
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
                        onClick={() =>
                          onStartEditTags(col.id, colTags.map((t) => `#${t}`).join(' '))
                        }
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
                      onClick={() => onInspectCollection(col)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Ver / Editar cartas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleCollectionPublic(col)}
                      title={
                        col.is_public
                          ? 'Visible en Explorar Comunidad. Pulsa para hacerla privada.'
                          : 'Privada. Pulsa para compartirla en la Comunidad.'
                      }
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
                    onClick={() => onDeleteCollection(col.id)}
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
  );
}
