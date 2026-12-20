import React, { useEffect, useState } from 'react';
import { CheckCircle2, Trophy, Upload, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile } from '../utils/api';
import type { Challenge } from '../types';

const ORG_TYPES = ['Individual', 'School', 'College', 'Village', 'Apartment', 'Organisation'];

interface Participation {
  id: string;
  challenge_id: string;
  org_name: string;
  org_type: string;
  status: string;
  evidence_status?: string;
  verification_note?: string;
}

interface LeaderboardRow {
  id: string;
  name: string;
  is_demo: number;
  district: string;
  state: string;
  total_points: number;
}

export const ChallengesPage: React.FC = () => {
  const { user, language, isOffline, lowBandwidth, setAuthModalOpen, showToast, t, tv, translateTexts } = useApp();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [translated, setTranslated] = useState<Record<string, string>>({});
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [participations, setParticipations] = useState<Record<string, Participation>>({});

  const [orgType, setOrgType] = useState('Individual');
  const [orgName, setOrgName] = useState('');
  const [activeEvidenceChallenge, setActiveEvidenceChallenge] = useState<string | null>(null);
  const [evidenceText, setEvidenceText] = useState('');
  const [evidencePhoto, setEvidencePhoto] = useState('');

  const loadData = async () => {
    try {
      const res = await apiFetch<{
        challenges: Challenge[];
        leaderboard: LeaderboardRow[];
        myParticipations: Participation[];
      }>('/api/challenges');
      setChallenges(res.challenges);
      setLeaderboard(res.leaderboard);
      const map: Record<string, Participation> = {};
      for (const p of res.myParticipations) {
        map[p.challenge_id] = p;
      }
      setParticipations(map);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  useEffect(() => {
    if (language === 'en' || challenges.length === 0) {
      setTranslated({});
      return;
    }
    const list: string[] = [];
    for (const c of challenges) {
      list.push(c.title, c.description, c.target_label, c.competition_scope, c.category);
    }
    translateTexts(list, 'challenges').then(setTranslated);
  }, [language, challenges, translateTexts]);

  const tr = (text: string): string => (language === 'en' ? text : translated[text] || text);

  const handleJoin = async (challengeId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      await apiFetch(`/api/challenges/${challengeId}/join`, {
        method: 'POST',
        body: JSON.stringify({ orgName, orgType }),
      });
      showToast('success', t('actionSuccess'));
      loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handlePhotoUpload = async (file: File) => {
    try {
      const compressed = await compressImageFile(file, 900, 0.7);
      const up = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: compressed.dataUrl }),
      });
      setEvidencePhoto(up.url);
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleSubmitEvidence = async (partId: string) => {
    if (!evidenceText.trim()) {
      showToast('error', t('validationRequired'));
      return;
    }
    try {
      await apiFetch(`/api/challenges/participation/${partId}/evidence`, {
        method: 'POST',
        body: JSON.stringify({
          description: evidenceText,
          photoUrl: evidencePhoto,
          progressValue: 1,
        }),
      });
      showToast('success', t('actionSuccess'));
      setActiveEvidenceChallenge(null);
      setEvidenceText('');
      setEvidencePhoto('');
      loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('challengesScopeLabel')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('challengesTitle')}</h1>
          <p className="text-sm text-slate-600 mt-1">{t('challengesSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white border border-[#DDE3DC] rounded-xl p-2.5">
          <select
            value={orgType}
            onChange={(e) => setOrgType(e.target.value)}
            className="px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-[#F7F6F2]"
          >
            {ORG_TYPES.map((ot) => (
              <option key={ot} value={ot}>{tv(ot)}</option>
            ))}
          </select>
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder={t('organizationOptional')}
            className="px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs w-56"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {challenges.map((c) => {
            const part = participations[c.id];
            return (
              <article key={c.id} className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col justify-between">
                <div>
                  {!lowBandwidth && (
                    <div className="h-36 bg-[#EEF2ED]">
                      <img src={c.image_url} alt={tr(c.title)} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5 space-y-2">
                    <div className="text-xs text-slate-500">
                      {tr(c.category)} · <strong className="text-[#14532D] tabular-nums">{c.points_reward} {t('challengesPointsLabel')}</strong>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">{tr(c.title)}</h2>
                    <p className="text-xs sm:text-sm text-slate-600">{tr(c.description)}</p>
                    <div className="text-xs text-slate-500 pt-1">
                      {tr(c.target_label)} · {tr(c.competition_scope)}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 space-y-2.5">
                  {!part ? (
                    <button
                      type="button"
                      disabled={isOffline}
                      onClick={() => handleJoin(c.id)}
                      className="w-full py-2 bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {t('challengesJoinBtn')}
                    </button>
                  ) : part.status === 'verified' ? (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                      <CheckCircle2 className="w-4 h-4" /> {t('challengesVerifiedStatus')}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{tv(part.status)}</span>
                        <button
                          type="button"
                          onClick={() => setActiveEvidenceChallenge(activeEvidenceChallenge === c.id ? null : c.id)}
                          className="font-semibold text-[#14532D] hover:underline cursor-pointer"
                        >
                          {t('challengesSubmitEvidenceBtn')}
                        </button>
                      </div>
                      {activeEvidenceChallenge === c.id && (
                        <div className="p-3 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-2">
                          <textarea
                            rows={2}
                            value={evidenceText}
                            onChange={(e) => setEvidenceText(e.target.value)}
                            placeholder={t('challengesEvidenceDesc')}
                            className="w-full px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                          />
                          <label className="inline-flex items-center gap-1.5 text-xs text-[#14532D] cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{evidencePhoto ? '✓' : t('uploadPhotoOptional')}</span>
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handlePhotoUpload(e.target.files[0])} />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleSubmitEvidence(part.id)}
                            className="w-full py-1.5 bg-[#15803D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {t('challengesSubmitEvidenceBtn')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <aside className="lg:col-span-4 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Trophy className="w-5 h-5 text-amber-600" />
            <h2>{t('challengesLeaderboardTitle')}</h2>
          </div>
          <div className="space-y-2.5">
            {leaderboard.map((row, idx) => (
              <div key={row.id} className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-bold text-slate-500 w-5 tabular-nums">{idx + 1}.</span>
                  <div className="truncate">
                    <div className="font-semibold text-slate-900 truncate">{row.name}</div>
                    <div className="text-xs text-slate-500">
                      {row.district || t('locIndia')}, {row.state || ''}{row.is_demo ? ` · ${t('demoLabel')}` : ''}
                    </div>
                  </div>
                </div>
                <span className="font-bold text-[#14532D] tabular-nums shrink-0">
                  {row.total_points} {t('challengesPointsLabel')}
                </span>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-xl bg-[#EEF2ED] text-xs text-[#14532D] flex items-start gap-2">
            <Users className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t('challengesSubtitle')}</span>
          </div>
        </aside>
      </div>
    </main>
  );
};
