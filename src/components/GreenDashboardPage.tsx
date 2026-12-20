import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Copy,
  MessageSquare,
  Share2,
  ShieldCheck,
  User,
  ArrowRight,
  BarChart3,
  Users,
  Target,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LocationSelector, type LocationValue } from './LocationSelector';
import { apiFetch, formatIndianDate, formatINR } from '../utils/api';
import type { PageRoute, RoleWorkspaceData } from '../types';
import type { TranslationKeys } from '../i18n/translations';

interface DashboardData {
  summary: {
    totalWasteRecycledKg: number;
    totalItemsReused: number;
    totalItemsDonated: number;
    organicWasteCompostedKg: number;
    agriWasteRecoveredKg: number;
    agriWasteSoldKg: number;
    completedPickups: number;
    completedReuseProjects: number;
    challengesJoined: number;
    verifiedGreenPoints: number;
    badges: string[];
    isDemoAccount: boolean;
  };
  communityComparison: {
    userTotalKg: number;
    communityAvgKg: number;
    activeVerifiedContributors: number;
    platformVerifiedTotalKg: number;
  };
  milestones: Array<{
    label: string;
    target: string;
    done: boolean;
  }>;
  charts: {
    byCategory: Array<{ category: string; kg: number }>;
    byMonth: Array<{ month: string; kg: number }>;
  };
  history: Array<{
    id: string;
    category: string;
    weight_kg: number;
    items_count: number;
    source_type: string;
    verified: number;
    is_demo: number;
    recorded_at: string;
  }>;
  methodology: {
    title: string;
    explanation: string;
    uncertaintyNote: string;
  };
}

const ALL_BADGES = [
  'Green Beginner',
  'Recycling Champion',
  'Eco Warrior',
  'Agricultural Hero',
  'Zero Waste Hero',
];

const FEEDBACK_CATEGORIES = [
  'Collection Service Rating',
  'Marketplace Issue',
  'AI Identification Report',
  'Reuse Tutorial Rating',
  'Feature Suggestion',
  'Support Complaint',
];

function getRoleWorkspaceConfig(
  ws: RoleWorkspaceData | null,
  t: (k: keyof TranslationKeys) => string,
  tv: (raw: string | null | undefined) => string
): {
  title: string;
  subtitle: string;
  cards: Array<{ label: string; value: string }>;
  actions: Array<{ label: string; route: PageRoute }>;
} {
  if (!ws) {
    return {
      title: t('dashboardTitle'),
      subtitle: t('loadingLabel'),
      cards: [],
      actions: [],
    };
  }
  const m = ws.metrics;
  const roleLabel = tv(ws.role);

  switch (ws.role) {
    case 'farmer':
      return {
        title: `${roleLabel} · ${t('navAgriMarket')}`,
        subtitle: t('agriMarketSubtitle'),
        cards: [
          { label: t('myListingsTab'), value: String(m.myAgriListings) },
          { label: t('incomingRequests'), value: String(m.pendingAgriSales) },
          { label: t('navAgriMarket'), value: formatINR(m.totalSalesInr) },
          { label: t('myPickupBookings'), value: String(m.myPickupsOpen) },
        ],
        actions: [
          { label: t('navAgriMarket'), route: 'agri-marketplace' },
          { label: t('pickupAgriTab'), route: 'pickups' },
          { label: t('navReuse'), route: 'reuse' },
        ],
      };
    case 'buyer':
    case 'recycling_business':
      return {
        title: `${roleLabel} · ${t('navMarketplaces')}`,
        subtitle: t('agriMarketSubtitle'),
        cards: [
          { label: t('outgoingRequests'), value: String(m.myPurchases) },
          { label: t('myOrdersTab'), value: String(m.myRequests) },
          { label: t('completedActivities'), value: String(m.myTransactionsCount) },
          { label: t('myPickupBookings'), value: String(m.myPickupsOpen) },
        ],
        actions: [
          { label: t('navAgriMarket'), route: 'agri-marketplace' },
          { label: t('navHouseholdMarket'), route: 'marketplace' },
          { label: t('navCentres'), route: 'centres' },
        ],
      };
    case 'waste_collector':
    case 'agricultural_collector':
      return {
        title: `${roleLabel} · ${t('collectorDispatchTitle')}`,
        subtitle: t('pickupsPageSubtitle'),
        cards: [
          { label: t('collectorDispatchTitle'), value: String(m.collectorQueueCount) },
          { label: t('completedActivities'), value: String(ws.collectorProfile?.completed_count ?? 0) },
          { label: t('ratedLabel'), value: `${ws.collectorProfile?.rating_avg ?? 5.0} / 5` },
          { label: t('vehicleNumberLabel'), value: ws.collectorProfile?.vehicle_number || '-' },
        ],
        actions: [
          { label: t('collectorDispatchTitle'), route: 'pickups' },
          { label: t('navCentres'), route: 'centres' },
        ],
      };
    case 'healthcare_facility':
    case 'biomedical_collector':
    case 'treatment_facility':
      return {
        title: `${roleLabel} · ${t('navBiomedical')}`,
        subtitle: t('bioRulesStandard'),
        cards: [
          { label: t('bioContainerId'), value: String(ws.biomedicalSummary?.openContainers ?? 0) },
          { label: t('bioMarkCompletedBtn'), value: String(ws.biomedicalSummary?.treatedContainers ?? 0) },
          { label: t('myPickupBookings'), value: String(m.myPickupsOpen) },
          { label: t('navChallenges'), value: String(m.totalChallenges) },
        ],
        actions: [
          { label: t('openBioPortalBtn'), route: 'biomedical' },
          { label: t('navCentres'), route: 'centres' },
        ],
      };
    case 'ngo':
      return {
        title: `${roleLabel} · ${t('navChallenges')}`,
        subtitle: t('challengesSubtitle'),
        cards: [
          { label: t('navChallenges'), value: String(m.totalChallenges) },
          { label: t('myListingsTab'), value: String(m.myHhListings) },
          { label: t('completedActivities'), value: String(m.myTransactionsCount) },
          { label: t('myPickupBookings'), value: String(m.myPickupsOpen) },
        ],
        actions: [
          { label: t('navChallenges'), route: 'challenges' },
          { label: t('navHouseholdMarket'), route: 'marketplace' },
          { label: t('navReuse'), route: 'reuse' },
        ],
      };
    case 'admin':
      return {
        title: `${roleLabel} · ${t('adminTitle')}`,
        subtitle: t('adminSubtitle'),
        cards: [
          { label: t('navChallenges'), value: String(m.totalChallenges) },
          { label: t('myListingsTab'), value: String(m.myHhListings + m.myAgriListings) },
          { label: t('completedActivities'), value: String(m.myTransactionsCount) },
          { label: t('myPickupBookings'), value: String(m.myPickupsOpen) },
        ],
        actions: [
          { label: t('navAdmin'), route: 'admin' },
          { label: t('navBiomedical'), route: 'biomedical' },
          { label: t('navPickups'), route: 'pickups' },
        ],
      };
    default:
      return {
        title: `${roleLabel} · ${t('navImpact')}`,
        subtitle: t('householdMarketSubtitle'),
        cards: [
          { label: t('myListingsTab'), value: String(m.myHhListings) },
          { label: t('outgoingRequests'), value: String(m.myRequests) },
          { label: t('myPickupBookings'), value: String(m.myPickupsOpen) },
          { label: t('completedActivities'), value: String(m.myTransactionsCount) },
        ],
        actions: [
          { label: t('navHouseholdMarket'), route: 'marketplace' },
          { label: t('navPickups'), route: 'pickups' },
          { label: t('navSmartAi'), route: 'ai-identify' },
        ],
      };
  }
}

export const GreenDashboardPage: React.FC = () => {
  const {
    user,
    language,
    lowBandwidth,
    setLowBandwidth,
    setAuthModalOpen,
    refreshUser,
    showToast,
    setRoute,
    t,
    tv,
    translateTexts,
  } = useApp();

  const [data, setData] = useState<DashboardData | null>(null);
  const [workspace, setWorkspace] = useState<RoleWorkspaceData | null>(null);
  const [activeTab, setActiveTab] = useState<'impact' | 'profile' | 'feedback'>('impact');
  const [txMap, setTxMap] = useState<Record<string, string>>({});

  // Profile state with full cascading Karnataka location
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [location, setLocation] = useState<LocationValue>({
    country: 'India',
    state: user?.state || 'Karnataka',
    district: user?.district || 'Mandya',
    taluk: user?.taluk || '',
    village: user?.village || '',
    pincode: user?.pincode || '',
  });

  // Feedback / Support state
  const [fbCategory, setFbCategory] = useState(FEEDBACK_CATEGORIES[0]);
  const [fbRating, setFbRating] = useState('5');
  const [fbSubject, setFbSubject] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [myFeedback, setMyFeedback] = useState<
    Array<{ id: string; category: string; subject: string; status: string; admin_response: string; created_at: string }>
  >([]);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone);
    setAddress(user.address);
    setLocation({
      country: 'India',
      state: user.state || 'Karnataka',
      district: user.district || '',
      taluk: user.taluk || '',
      village: user.village || '',
      pincode: user.pincode || '',
    });

    apiFetch<DashboardData>('/api/dashboard/contributions').then(setData).catch(() => {});
    apiFetch<RoleWorkspaceData>('/api/dashboard/role-workspace').then(setWorkspace).catch(() => {});
    apiFetch<{ items: typeof myFeedback }>('/api/feedback')
      .then((res) => setMyFeedback(res.items))
      .catch(() => {});
  }, [user]);

  const s = data?.summary;
  const totalDivertedKg =
    (s?.totalWasteRecycledKg || 0) + (s?.organicWasteCompostedKg || 0) + (s?.agriWasteRecoveredKg || 0);
  const rawStory = `I joined Waste to Worth. I recycled and diverted ${Math.round(totalDivertedKg * 10) / 10} kg of waste, donated ${s?.totalItemsDonated || 0} items, reused ${s?.totalItemsReused || 0} items, and earned ${s?.verifiedGreenPoints || 0} verified green points.`;

  useEffect(() => {
    if (language === 'en') {
      setTxMap({});
      return;
    }
    const texts: string[] = [...FEEDBACK_CATEGORIES, rawStory];
    if (data?.milestones) {
      for (const m of data.milestones) texts.push(m.label);
    }
    if (data?.methodology) {
      texts.push(data.methodology.title, data.methodology.explanation, data.methodology.uncertaintyNote);
    }
    if (data?.history) {
      for (const h of data.history) texts.push(h.source_type.replace('_', ' '));
    }
    for (const f of myFeedback) {
      texts.push(f.category);
      if (f.admin_response) texts.push(f.admin_response);
    }
    translateTexts(texts, 'dashboard').then(setTxMap);
  }, [language, data, myFeedback, rawStory, translateTexts]);

  const tr = (text: string) => {
    if (!text) return '';
    if (language === 'en') return text;
    if (txMap[text] && txMap[text] !== text) return txMap[text];
    const fromDict = tv(text);
    return fromDict !== text ? fromDict : txMap[text] || text;
  };

  if (!user) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <Award className="w-12 h-12 text-[#14532D] mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">{t('dashboardTitle')}</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">{t('dashboardSubtitle')}</p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="px-6 py-2.5 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          {t('signIn')}
        </button>
      </main>
    );
  }

  const storyText = tr(rawStory);

  const copyStory = async () => {
    try {
      await navigator.clipboard.writeText(storyText);
      showToast('success', t('actionSuccess'));
    } catch {
      showToast('info', storyText);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          phone,
          state: location.state,
          district: location.district,
          taluk: location.taluk,
          village: location.village,
          pincode: location.pincode,
          address,
        }),
      });
      await refreshUser();
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleToggleLowBandwidth = (checked: boolean) => {
    setLowBandwidth(checked);
    apiFetch('/api/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify({ lowBandwidthMode: checked }),
    }).catch(() => {});
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          category: fbCategory,
          rating: Number(fbRating),
          subject: fbSubject,
          message: fbMessage,
        }),
      });
      showToast('success', t('actionSuccess'));
      setFbSubject('');
      setFbMessage('');
      const res = await apiFetch<{ items: typeof myFeedback }>('/api/feedback');
      setMyFeedback(res.items);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const maxCatKg = Math.max(1, ...(data?.charts.byCategory.map((c) => c.kg) || [1]));
  const maxMonthKg = Math.max(1, ...(data?.charts.byMonth.map((m) => m.kg) || [1]));
  const wsConfig = getRoleWorkspaceConfig(workspace, t, tv);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">
            {user.name} · {tv(user.role)}
            {user.district ? ` · ${user.district}, ${user.state}` : ''}
            {user.is_demo ? ` · ${t('demoLabel')}` : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('dashboardTitle')}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-[#DDE3DC] rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('impact')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeTab === 'impact' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('overviewTab')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeTab === 'profile' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('profileTab')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('feedback')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeTab === 'feedback' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('feedbackTab')}
            </button>
          </div>

          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setRoute('admin')}
              className="px-4 py-2 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('navAdmin')}
            </button>
          )}
        </div>
      </div>

      {activeTab === 'impact' && (
        <div className="space-y-6">
          {/* Role-Specific Operational Workspace */}
          {workspace && (
            <section className="bg-[#EEF2ED] border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#14532D]">{wsConfig.title}</h2>
                  <p className="text-xs text-slate-700">{wsConfig.subtitle}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {wsConfig.actions.map((act) => (
                    <button
                      key={act.route + act.label}
                      type="button"
                      onClick={() => setRoute(act.route)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 bg-white border border-[#DDE3DC] hover:border-[#15803D] text-[#14532D] text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {wsConfig.cards.map((c) => (
                  <div key={c.label} className="bg-white border border-[#DDE3DC] rounded-xl p-3.5">
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{c.value}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Verified KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: t('wasteCollectedKg'), value: `${s?.totalWasteRecycledKg ?? 0} kg` },
              { label: t('farmersConnected'), value: `${s?.agriWasteRecoveredKg ?? 0} kg` },
              { label: t('navAgriMarket'), value: `${s?.agriWasteSoldKg ?? 0} kg` },
              { label: t('itemsReused'), value: `${(s?.totalItemsReused ?? 0) + (s?.totalItemsDonated ?? 0)}` },
              { label: t('greenPointsLabel'), value: `${s?.verifiedGreenPoints ?? 0}` },
            ].map((m) => (
              <div key={m.label} className="bg-white border border-[#DDE3DC] rounded-xl p-4">
                <div className="text-xs text-slate-500">{m.label}</div>
                <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">{m.value}</div>
              </div>
            ))}
          </div>

          {/* Shareable Story + Badges */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-[#14532D] text-white rounded-2xl p-6 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs text-emerald-200 font-semibold">
                <Share2 className="w-4 h-4" /> {t('simpleMyContribution')}
              </div>
              <p className="text-lg font-medium leading-relaxed">&ldquo;{storyText}&rdquo;</p>
              <button
                type="button"
                onClick={copyStory}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white text-[#14532D] text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> {t('simpleMyContribution')}
              </button>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('badgesEarnedLabel')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {ALL_BADGES.map((badge) => {
                  const earned = s?.badges.includes(badge);
                  return (
                    <div
                      key={badge}
                      className={`p-3 rounded-xl border text-xs ${
                        earned
                          ? 'bg-[#EEF2ED] border-[#15803D] text-[#14532D] font-semibold'
                          : 'bg-slate-50 border-[#DDE3DC] text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Award className="w-4 h-4 shrink-0" />
                        <span>{tv(badge)}</span>
                      </div>
                      <div className="text-[11px] mt-1">{earned ? t('challengesVerifiedStatus') : '—'}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Milestones + Honest Community Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Target className="w-4 h-4 text-[#14532D]" /> {t('milestonesTitle')}
              </div>
              <div className="space-y-2.5">
                {(data?.milestones || []).map((ms) => (
                  <div key={ms.label} className="flex items-center justify-between p-3 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${ms.done ? 'text-[#15803D]' : 'text-slate-300'}`} />
                      <span className={ms.done ? 'font-semibold text-slate-900' : 'text-slate-600'}>{tr(ms.label)}</span>
                    </div>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {ms.done ? tv('Completed') : ms.target}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Users className="w-4 h-4 text-[#14532D]" /> {t('communityCompareTitle')}
              </div>
              <p className="text-xs text-slate-600">{t('verifiedCommunityImpact')}</p>
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-3.5 rounded-xl bg-[#EEF2ED] border border-[#DDE3DC]">
                  <div className="text-xs text-slate-600">{t('yourTotalLabel')}</div>
                  <div className="text-2xl font-bold text-[#14532D] mt-0.5">{data?.communityComparison?.userTotalKg ?? 0} kg</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="text-xs text-slate-600">{t('communityAvgLabel')}</div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">{data?.communityComparison?.communityAvgKg ?? 0} kg</div>
                </div>
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                {t('registeredUsers')}: <strong>{data?.communityComparison?.activeVerifiedContributors ?? 0}</strong> ·{' '}
                {t('wasteCollectedKg')}: <strong>{data?.communityComparison?.platformVerifiedTotalKg ?? 0} kg</strong>
              </div>
            </div>
          </div>

          {/* Monthly Trend + Category Impact Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#14532D]" /> {t('monthlyChartTitle')}
              </h2>
              {!data?.charts.byMonth.length ? (
                <p className="text-sm text-slate-500 py-8 text-center">{t('emptyListTitle')}</p>
              ) : (
                <div className="space-y-3">
                  {data.charts.byMonth.map((m) => (
                    <div key={m.month} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="font-mono tabular-nums">{m.month}</span>
                        <span className="tabular-nums font-bold text-[#14532D]">{m.kg} kg</span>
                      </div>
                      <div className="h-2.5 bg-[#F7F6F2] rounded overflow-hidden">
                        <div
                          className="h-full bg-[#14532D]"
                          style={{ width: `${Math.max(6, (m.kg / maxMonthKg) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">{t('categoryChartTitle')}</h2>
              {!data?.charts.byCategory.length ? (
                <p className="text-sm text-slate-500 py-8 text-center">{t('emptyListTitle')}</p>
              ) : (
                <div className="space-y-3">
                  {data.charts.byCategory.map((item) => (
                    <div key={item.category} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>{tv(item.category)}</span>
                        <span className="tabular-nums font-bold text-[#14532D]">{item.kg} kg</span>
                      </div>
                      <div className="h-2.5 bg-[#F7F6F2] rounded overflow-hidden">
                        <div
                          className="h-full bg-[#15803D]"
                          style={{ width: `${Math.max(6, (item.kg / maxCatKg) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Contribution History */}
          <div className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('historyTab')}</h2>
            {!data?.history.length ? (
              <p className="text-sm text-slate-500 py-8 text-center">{t('emptyListTitle')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                      <th className="py-2 pr-3">{t('historyTab')}</th>
                      <th className="py-2 pr-3">{t('categoryLabel')}</th>
                      <th className="py-2 pr-3 text-right">{t('quantityLabel')} (kg)</th>
                      <th className="py-2 text-right">{t('preferredDateLabel')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.history.map((h) => (
                      <tr key={h.id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3">
                          {tr(h.source_type.replace('_', ' '))}
                          {h.is_demo ? ` (${t('demoLabel')})` : ''}
                        </td>
                        <td className="py-2.5 pr-3 text-[#14532D] font-medium">{tv(h.category)}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">{h.weight_kg} kg</td>
                        <td className="py-2.5 text-right text-slate-500 tabular-nums">{formatIndianDate(h.recorded_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Methodology */}
          {data?.methodology && (
            <div className="bg-[#EEF2ED] border border-[#DDE3DC] rounded-2xl p-5 space-y-1.5 text-xs text-slate-700">
              <div className="font-bold text-[#14532D] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> {t('methodologyTitle')}
              </div>
              <p>{tr(data.methodology.explanation)}</p>
              <p className="text-slate-600">{tr(data.methodology.uncertaintyNote)}</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveProfile} className="lg:col-span-8 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <User className="w-5 h-5 text-[#14532D]" /> {t('editProfileTitle')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('fullName')}</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('phoneLabel')}</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            <LocationSelector
              value={location}
              onChange={setLocation}
              showCountry
              showTaluk
              showVillage
              showPincode
              required
            />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('houseAddressLabel')}</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
              />
            </div>

            <button type="submit" className="px-5 py-2.5 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
              {t('saveChanges')}
            </button>
          </form>

          <div className="lg:col-span-4 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('accessibilityTitle')}</h2>
            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => handleToggleLowBandwidth(e.target.checked)}
                className="mt-1 rounded border-[#DDE3DC] text-[#14532D]"
              />
              <span>{t('lowBandwidthLabel')}</span>
            </label>
          </div>
        </div>
      )}

      {activeTab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleFeedbackSubmit} className="lg:col-span-5 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <MessageSquare className="w-5 h-5 text-[#14532D]" /> {t('submitFeedbackTitle')}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('categoryLabel')}</label>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  className="w-full px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                >
                  {FEEDBACK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {tr(cat)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('ratedLabel')}</label>
                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(e.target.value)}
                  className="w-full px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white tabular-nums"
                >
                  <option value="5">5 / 5</option>
                  <option value="4">4 / 5</option>
                  <option value="3">3 / 5</option>
                  <option value="2">2 / 5</option>
                  <option value="1">1 / 5</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('feedbackSubject')} *</label>
              <input
                type="text"
                required
                value={fbSubject}
                onChange={(e) => setFbSubject(e.target.value)}
                className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('feedbackMessage')} *</label>
              <textarea
                required
                rows={3}
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
              />
            </div>
            <button type="submit" className="w-full py-2.5 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
              {t('sendFeedbackBtn')}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t('feedbackTab')}</h2>
            {myFeedback.length === 0 ? (
              <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
            ) : (
              myFeedback.map((f) => (
                <div key={f.id} className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-1 text-sm">
                  <div className="flex justify-between font-semibold">
                    <span>{f.subject}</span>
                    <span className="text-[#15803D]">{tv(f.status)}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {tr(f.category)} · {formatIndianDate(f.created_at)}
                  </div>
                  {f.admin_response && (
                    <div className="mt-2 p-2.5 rounded-lg bg-white border border-[#DDE3DC] text-xs text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {tr(f.admin_response)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </main>
  );
};
