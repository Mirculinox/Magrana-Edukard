import { useEffect, useState } from 'react';
import { Search, Eye, Download } from 'lucide-react';
import { CommunitySignalsBar, useMagranaI18n } from '@magrana/ui';
import { HelpGuideButton } from './HelpGuideButton';
import { supabase } from '../utils/supabase';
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
  const { t } = useMagranaI18n();
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [metricsById, setMetricsById] = useState<Record<string, { hearts: number; checks: number; stars: number }>>({});
  const [heartedIds, setHeartedIds] = useState<Set<string>>(new Set());
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [monthlyStarUsed, setMonthlyStarUsed] = useState(false);
  const [signalBusyId, setSignalBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const currentMonth = new Date().toISOString().slice(0, 7);
        const [modRes, metricsRes, reactRes] = await Promise.all([
          supabase
            .from('community_moderation_cases')
            .select('activity_id, status')
            .eq('source_app', 'edukard')
            .in('status', [
              'hidden_quality',
              'hidden_personal_data',
              'pending_admin_inappropriate',
              'resolved_private',
              'resolved_warning',
              'resolved_banned',
            ]),
          supabase
            .from('community_activity_metrics')
            .select('activity_id, hearts_count, verified_checks_count, stars_count')
            .eq('source_app', 'edukard'),
          currentUserId
            ? supabase
                .from('community_activity_reactions')
                .select('activity_id, reaction_type, month_key')
                .eq('user_id', currentUserId)
            : Promise.resolve({ data: [] }),
        ]);
        if (!active) return;
        setHiddenIds(new Set((modRes.data || []).map((r: any) => String(r.activity_id))));

        const mMap: Record<string, { hearts: number; checks: number; stars: number }> = {};
        for (const r of (metricsRes.data || []) as any[]) {
          mMap[String(r.activity_id)] = {
            hearts: Number(r.hearts_count || 0),
            checks: Number(r.verified_checks_count || 0),
            stars: Number(r.stars_count || 0),
          };
        }
        setMetricsById(mMap);

        const hSet = new Set<string>();
        const sSet = new Set<string>();
        let usedMonthStar = false;
        for (const r of (reactRes.data || []) as any[]) {
          if (r.reaction_type === 'heart') hSet.add(String(r.activity_id));
          if (r.reaction_type === 'star') {
            sSet.add(String(r.activity_id));
            if (r.month_key === currentMonth) usedMonthStar = true;
          }
        }
        setHeartedIds(hSet);
        setStarredIds(sSet);
        setMonthlyStarUsed(usedMonthStar);
      } catch {
        // Tablas comunitarias pendientes de migración
      }
    })();
    return () => { active = false; };
  }, [currentUserId, communityCollections.length]);

  const handleToggleHeart = async (col: EdukardCollection) => {
    if (!currentUserId) return;
    setSignalBusyId(col.id);
    try {
      const { data } = await supabase.rpc('toggle_community_heart', {
        p_source_app: 'edukard',
        p_activity_id: col.id,
        p_author_user_id: col.teacher_id || null,
      });
      if (data?.ok) {
        setHeartedIds((prev) => {
          const next = new Set(prev);
          if (data.hearted) next.add(col.id);
          else next.delete(col.id);
          return next;
        });
        setMetricsById((prev) => ({
          ...prev,
          [col.id]: {
            hearts: Number(data.hearts_count ?? 0),
            checks: prev[col.id]?.checks || 0,
            stars: prev[col.id]?.stars || 0,
          },
        }));
      }
    } finally {
      setSignalBusyId(null);
    }
  };

  const handleGiveStar = async (col: EdukardCollection) => {
    if (!currentUserId || monthlyStarUsed || col.teacher_id === currentUserId) return;
    setSignalBusyId(col.id);
    try {
      const { data } = await supabase.rpc('grant_community_star', {
        p_source_app: 'edukard',
        p_activity_id: col.id,
        p_activity_title: col.title || 'Colección',
        p_author_user_id: col.teacher_id || null,
      });
      if (data?.ok) {
        setMonthlyStarUsed(true);
        setStarredIds((prev) => new Set(prev).add(col.id));
        setMetricsById((prev) => ({
          ...prev,
          [col.id]: {
            hearts: prev[col.id]?.hearts || 0,
            checks: prev[col.id]?.checks || 0,
            stars: Number(data.stars_count ?? (prev[col.id]?.stars || 0) + 1),
          },
        }));
      }
    } finally {
      setSignalBusyId(null);
    }
  };

  const visibleCollections = communityCollections.filter((c) => !hiddenIds.has(c.id));

  const allTags = Array.from(
    new Set(visibleCollections.flatMap((c) => (Array.isArray(c.tags) ? c.tags : [])))
  ).slice(0, 16);

  const q = exploreQuery.trim().toLowerCase().replace(/^#+/, '');
  const filtered = visibleCollections.filter((col) => {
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
            {t('explore.title')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t('explore.subtitle')}
          </p>
        </div>
        <HelpGuideButton
          title={t('explore.helpTitle')}
          subtitle={t('explore.helpSubtitle')}
          items={[
            {
              label: t('explore.help1Label'),
              description: t('explore.help1Desc'),
            },
            {
              label: t('explore.help2Label'),
              description: t('explore.help2Desc'),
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
            placeholder={t('explore.searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl magrana-input text-sm"
          />
        </div>

        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
              {t('explore.hashtagsLabel')}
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
                {t('explore.clearFilterBtn')}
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
          {t('explore.emptyResult')}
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
                      {col.subject || t('cols.subjectFallback')}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t('explore.byAuthor', { author: col.author_name || t('teacher.roleFallback') })}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">{col.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{col.description}</p>
                  {colTags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {colTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => onExploreQueryChange(`#${tag}`)}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 cursor-pointer"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="pt-1.5">
                    <CommunitySignalsBar
                      heartsCount={metricsById[col.id]?.hearts || 0}
                      checksCount={metricsById[col.id]?.checks || 0}
                      starsCount={metricsById[col.id]?.stars || 0}
                      hasHearted={heartedIds.has(col.id)}
                      hasStarredThisActivity={starredIds.has(col.id)}
                      monthlyStarAvailable={!monthlyStarUsed}
                      isOwnActivity={isMine}
                      busy={signalBusyId === col.id}
                      onToggleHeart={() => handleToggleHeart(col)}
                      onGiveStar={() => handleGiveStar(col)}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/70">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                    {t('explore.clonesCount', { count: col.downloads_count || 0 })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectCollection(col)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('explore.viewCardsBtn')}</span>
                    </button>
                    {isMine ? (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        {t('explore.isYoursBadge')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={cloningId === col.id}
                        onClick={() => onCloneCollection(col)}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {cloningId === col.id ? t('explore.cloningBtn') : t('explore.cloneBtn')}
                        </span>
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
