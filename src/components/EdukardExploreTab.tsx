import { Search, Eye, Download } from 'lucide-react';
import { HelpGuideButton } from './HelpGuideButton';
import type { EdukardCollection } from '../types/edukard';

interface EdukardExploreTabProps {
  communityCollections: EdukardCollection[];
  exploreQuery: string;
  onExploreQueryChange: (value: string) => void;
  cloneNotice: string | null;
  cloningId: string | null;
  currentUserId?: string;
  onInspectCollection: (col: EdukardCollection) => void;
  onCloneCollection: (col: EdukardCollection) => void;
}

export function EdukardExploreTab({
  communityCollections,
  exploreQuery,
  onExploreQueryChange,
  cloneNotice,
  cloningId,
  currentUserId,
  onInspectCollection,
  onCloneCollection,
}: EdukardExploreTabProps) {
  const allTags = Array.from(
    new Set(communityCollections.flatMap((c) => (Array.isArray(c.tags) ? c.tags : [])))
  ).slice(0, 16);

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

  return (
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
              description:
                'Las colecciones que creas se comparten automáticamente para ayudar a otros docentes, pero puedes marcarlas como Privadas en cualquier momento.',
            },
            {
              label: 'Clonado independiente',
              description:
                'Al clonar una colección, obtienes tu propia copia en «Mis Colecciones» lista para activar en cualquiera de tus gamificaciones.',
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
            onChange={(e) => onExploreQueryChange(e.target.value)}
            placeholder="Buscar por título, asignatura o #hashtag (ej. #biologia, #4eso)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl magrana-input text-sm"
          />
        </div>

        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
              Hashtags:
            </span>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onExploreQueryChange(`#${tag}`)}
                className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 cursor-pointer"
              >
                #{tag}
              </button>
            ))}
            {exploreQuery && (
              <button
                type="button"
                onClick={() => onExploreQueryChange('')}
                className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Limpiar filtro
              </button>
            )}
          </div>
        )}
      </div>

      {cloneNotice && (
        <div className="p-3.5 rounded-xl magrana-card text-xs font-bold text-slate-900 dark:text-white">
          {cloneNotice}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="magrana-card rounded-2xl p-12 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          No se encontraron colecciones públicas con ese criterio.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((col) => {
            const colTags = Array.isArray(col.tags) ? col.tags : [];
            const isMine = col.teacher_id === currentUserId;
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
                          onClick={() => onExploreQueryChange(`#${t}`)}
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
                      onClick={() => onInspectCollection(col)}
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
                        onClick={() => onCloneCollection(col)}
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
      )}
    </section>
  );
}
