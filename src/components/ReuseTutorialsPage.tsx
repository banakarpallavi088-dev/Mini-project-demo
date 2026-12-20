import React, { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, Clock, Lightbulb, Play, Printer, Search, ShieldCheck, Star, Volume2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../utils/api';
import type { ReuseTutorial } from '../types';

const OFFLINE_CACHE_KEY = 'wtw_cached_tutorials_v1';

interface ProjectRow {
  id: string;
  tutorial_id: string;
  status: 'saved' | 'in_progress' | 'completed';
}

export const ReuseTutorialsPage: React.FC = () => {
  const { user, language, isOffline, lowBandwidth, setAuthModalOpen, showToast, speakText, t, tv, translateTexts } = useApp();
  const [tutorials, setTutorials] = useState<ReuseTutorial[]>([]);
  const [translatedStrings, setTranslatedStrings] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState(false);
  const [projects, setProjects] = useState<Record<string, ProjectRow>>({});
  const [domain, setDomain] = useState<'all' | 'agricultural' | 'household'>('all');
  const [selectedMaterial, setSelectedMaterial] = useState('All');
  const [q, setQ] = useState('');
  const [activeTutorial, setActiveTutorial] = useState<ReuseTutorial | null>(null);
  const [usingCache, setUsingCache] = useState(false);

  const loadTutorials = async () => {
    try {
      const res = await apiFetch<{ tutorials: ReuseTutorial[] }>('/api/tutorials');
      setTutorials(res.tutorials);
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(res.tutorials));
      setUsingCache(false);
    } catch {
      const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
      if (cached) {
        setTutorials(JSON.parse(cached));
        setUsingCache(true);
      }
    }
  };

  const loadMyProjects = async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ projects: ProjectRow[] }>('/api/tutorials/my-projects');
      const map: Record<string, ProjectRow> = {};
      for (const p of res.projects) {
        map[p.tutorial_id] = p;
      }
      setProjects(map);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadTutorials();
  }, [user]);

  useEffect(() => {
    loadMyProjects();
  }, [user]);

  useEffect(() => {
    if (language === 'en' || tutorials.length === 0) {
      setTranslatedStrings({});
      return;
    }
    let cancelled = false;
    setTranslating(true);
    const listStrings: string[] = [];
    for (const item of tutorials) {
      listStrings.push(item.title, item.waste_material, item.difficulty, item.estimated_time);
    }
    translateTexts(listStrings, 'reuse_tutorials')
      .then((res) => {
        if (!cancelled) setTranslatedStrings((prev) => ({ ...prev, ...res }));
      })
      .finally(() => {
        if (!cancelled) setTranslating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [language, tutorials, translateTexts]);

  useEffect(() => {
    if (language === 'en' || !activeTutorial) return;
    const detailStrings = [
      activeTutorial.title,
      activeTutorial.waste_material,
      activeTutorial.difficulty,
      activeTutorial.estimated_time,
      activeTutorial.safety_instructions,
      activeTutorial.possible_uses,
      activeTutorial.env_benefits,
      ...activeTutorial.tools,
      ...activeTutorial.steps,
    ];
    translateTexts(detailStrings, 'reuse_tutorial_detail').then((res) => {
      setTranslatedStrings((prev) => ({ ...prev, ...res }));
    });
  }, [language, activeTutorial, translateTexts]);

  const tr = (text: string): string => {
    if (language === 'en') return text;
    return translatedStrings[text] || text;
  };

  const updateProject = async (tutorialId: string, status: 'saved' | 'in_progress' | 'completed') => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (isOffline) {
      showToast('error', t('offlineNotice'));
      return;
    }
    try {
      await apiFetch(`/api/tutorials/${tutorialId}/progress`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setProjects((prev) => ({
        ...prev,
        [tutorialId]: { id: tutorialId, tutorial_id: tutorialId, status },
      }));
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const rateTutorial = async (tutorialId: string, rating: number) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await apiFetch<{ avg_rating: number; rating_count: number; user_rating: number }>(
        `/api/tutorials/${tutorialId}/rate`,
        {
          method: 'POST',
          body: JSON.stringify({ rating }),
        }
      );
      setTutorials((prev) =>
        prev.map((item) =>
          item.id === tutorialId
            ? { ...item, avg_rating: res.avg_rating, rating_count: res.rating_count, user_rating: res.user_rating }
            : item
        )
      );
      if (activeTutorial && activeTutorial.id === tutorialId) {
        setActiveTutorial((prev) =>
          prev ? { ...prev, avg_rating: res.avg_rating, rating_count: res.rating_count, user_rating: res.user_rating } : null
        );
      }
      showToast('success', `${t('actionSuccess')} (${rating}/5)`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const materialsList = Array.from(new Set(tutorials.map((item) => item.waste_material)));

  const filtered = tutorials.filter((item) => {
    if (domain !== 'all' && item.domain !== domain) return false;
    if (selectedMaterial !== 'All' && item.waste_material !== selectedMaterial) return false;
    if (q.trim()) {
      const ql = q.toLowerCase();
      return (
        item.title.toLowerCase().includes(ql) ||
        tr(item.title).toLowerCase().includes(ql) ||
        item.waste_material.toLowerCase().includes(ql) ||
        item.possible_uses.toLowerCase().includes(ql)
      );
    }
    return true;
  });

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('reuseSubtitle')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('reuseTitle')}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {translating && (
            <span className="text-xs font-medium text-[#14532D] bg-[#EEF2ED] border border-[#DDE3DC] px-3 py-1.5 rounded-lg">
              {t('reuseTranslatingNotice')}
            </span>
          )}
          {usingCache && (
            <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
              {t('offlineNotice')}
            </span>
          )}
        </div>
      </div>

      {/* Material Finder */}
      <section className="bg-[#EEF2ED] border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-[#14532D]">
          <Lightbulb className="w-5 h-5" />
          <h2>{t('simpleReuseIdeas')}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedMaterial('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              selectedMaterial === 'All'
                ? 'bg-[#14532D] text-white'
                : 'bg-white text-slate-700 border border-[#DDE3DC]'
            }`}
          >
            {t('allCategories')}
          </button>
          {materialsList.map((mat) => (
            <button
              key={mat}
              type="button"
              onClick={() => setSelectedMaterial(mat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                selectedMaterial === mat
                  ? 'bg-[#14532D] text-white'
                  : 'bg-white text-slate-700 border border-[#DDE3DC] hover:border-[#15803D]'
              }`}
            >
              {tr(mat)}
            </button>
          ))}
        </div>
      </section>

      {/* Search & Domain Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#DDE3DC] rounded-xl p-4">
        <div className="flex gap-1 p-1 bg-[#F7F6F2] border border-[#DDE3DC] rounded-lg">
          <button
            type="button"
            onClick={() => setDomain('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              domain === 'all' ? 'bg-white text-[#14532D] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t('reuseTabAll')} (<span className="tabular-nums">{tutorials.length}</span>)
          </button>
          <button
            type="button"
            onClick={() => setDomain('agricultural')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              domain === 'agricultural' ? 'bg-white text-[#14532D] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t('reuseTabAgri')}
          </button>
          <button
            type="button"
            onClick={() => setDomain('household')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              domain === 'household' ? 'bg-white text-[#14532D] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t('reuseTabHousehold')}
          </button>
        </div>
        <div className="flex-1 min-w-[220px] max-w-md flex items-center gap-2 px-3 py-2 border border-[#DDE3DC] rounded-lg bg-[#F7F6F2]">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="bg-transparent text-sm w-full focus:outline-none"
          />
        </div>
      </div>

      {/* Selected Tutorial Detail View */}
      {activeTutorial && (
        <section className="bg-white border border-[#15803D] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#DDE3DC]">
            <div>
              <div className="text-xs text-slate-500">
                {tv(activeTutorial.domain)} · {tr(activeTutorial.waste_material)} · {tr(activeTutorial.difficulty)}
                {activeTutorial.rating_count ? ` · ${activeTutorial.avg_rating}/5 (${activeTutorial.rating_count})` : ''}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">{tr(activeTutorial.title)}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakText(
                    `${tr(activeTutorial.title)}. ${t('reuseToolsNeeded')}: ${activeTutorial.tools.map(tr).join(', ')}. ${t('reuseStepsTitle')}: ${activeTutorial.steps.map(tr).join(' ')}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#EEF2ED] text-[#14532D] rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Volume2 className="w-4 h-4" /> {t('readAloud')}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-700 cursor-pointer hover:bg-[#F7F6F2]"
              >
                <Printer className="w-4 h-4" /> PDF / Print
              </button>
              <button
                type="button"
                onClick={() => setActiveTutorial(null)}
                className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
              >
                {t('closeBtn')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              {!lowBandwidth && (
                <img
                  src={activeTutorial.image_url}
                  alt={tr(activeTutorial.title)}
                  referrerPolicy="no-referrer"
                  className="w-full h-56 object-cover rounded-xl border border-[#DDE3DC]"
                />
              )}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="text-slate-500">{t('reuseEstTime')}</div>
                  <div className="font-bold text-slate-900 mt-0.5">{tr(activeTutorial.estimated_time)}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="text-slate-500">{t('reuseApproxCost')}</div>
                  <div className="font-bold text-slate-900 mt-0.5 tabular-nums">{activeTutorial.approx_cost_inr}</div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-2">
                <div className="text-xs font-bold text-slate-900">{t('reuseRateGuide')}</div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => rateTutorial(activeTutorial.id, starVal)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          (activeTutorial.user_rating || Math.round(activeTutorial.avg_rating || 0)) >= starVal
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs text-slate-600 tabular-nums ml-1">
                    {activeTutorial.rating_count ? `${activeTutorial.avg_rating} / 5 (${activeTutorial.rating_count})` : '—'}
                  </span>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-1.5">
                <div className="text-xs font-bold text-slate-900">{t('reuseToolsNeeded')}</div>
                <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                  {activeTutorial.tools.map((tool, idx) => (
                    <li key={idx}>{tr(tool)}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> {t('reuseSafetyTitle')}
                </div>
                <p className="text-xs text-amber-900">{tr(activeTutorial.safety_instructions)}</p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-3">{t('reuseStepsTitle')}</h3>
                <ol className="space-y-3">
                  {activeTutorial.steps.map((step, i) => (
                    <li key={i} className="flex gap-3 p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] text-sm text-slate-800">
                      <span className="font-bold text-[#14532D] tabular-nums shrink-0">0{i + 1}.</span>
                      <span>{tr(step)}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#EEF2ED] border border-[#DDE3DC]">
                  <div className="font-bold text-[#14532D] mb-1">{t('reuseBenefitsTitle')}</div>
                  <p className="text-slate-800">{tr(activeTutorial.possible_uses)}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#EEF2ED] border border-[#DDE3DC]">
                  <div className="font-bold text-[#14532D] mb-1">{t('navImpact')}</div>
                  <p className="text-slate-800">{tr(activeTutorial.env_benefits)}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => updateProject(activeTutorial.id, 'saved')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#DDE3DC] rounded-lg text-sm font-semibold text-slate-700 hover:bg-[#F7F6F2] cursor-pointer"
                >
                  <Bookmark className="w-4 h-4" /> {t('reuseSaveBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => updateProject(activeTutorial.id, 'in_progress')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#EEF2ED] text-[#14532D] rounded-lg text-sm font-semibold cursor-pointer"
                >
                  <Play className="w-4 h-4" /> {t('reuseStartBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => updateProject(activeTutorial.id, 'completed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532D] text-white rounded-lg text-sm font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> {t('reuseCompleteBtn')}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tutorial Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((tut) => {
          const proj = projects[tut.id];
          return (
            <article key={tut.id} className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col justify-between">
              <div>
                {!lowBandwidth && (
                  <div className="h-40 bg-[#EEF2ED]">
                    <img
                      src={tut.image_url}
                      alt={tr(tut.title)}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 space-y-2">
                  <div className="text-xs text-slate-500">
                    {tv(tut.domain)} · {tr(tut.waste_material)} · {tr(tut.difficulty)}
                    {proj ? ` · ${tv(proj.status)}` : ''}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{tr(tut.title)}</h3>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {tr(tut.estimated_time)}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">{tut.approx_cost_inr}</span>
                    {Number(tut.rating_count || 0) > 0 && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {tut.avg_rating} ({tut.rating_count})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTutorial(tut)}
                  className="text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  {t('reuseStepsTitle')}
                </button>
                {proj?.status === 'completed' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                    <CheckCircle2 className="w-4 h-4" /> {tv('completed')}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
};
