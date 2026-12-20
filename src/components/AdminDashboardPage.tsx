import React, { useEffect, useState } from 'react';
import { Check, Download, Plus, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LocationSelector, type LocationValue } from './LocationSelector';
import { apiFetch, downloadCsv, formatIndianDate } from '../utils/api';

interface AdminOverview {
  usersByRole: Array<{ role: string; count: number }>;
  pendingEvidence: Array<{
    id: string;
    challenge_title: string;
    user_name: string;
    description: string;
    photo_url: string;
    submitted_at: string;
  }>;
  allUsers: Array<{
    id: string;
    email: string;
    role: string;
    name: string;
    verified: number;
    is_demo: number;
    state: string;
    district: string;
    organization_name: string;
    authorization_status: string;
  }>;
  auditLogs: Array<{
    id: string;
    actor_role: string;
    action: string;
    entity_type: string;
    details: string;
    created_at: string;
  }>;
  pickupsSummary: Array<{ status: string; count: number }>;
  pickupsByService: Array<{ booking_type: string; status: string; count: number }>;
  biomedicalByStatus: Array<{ status: string; count: number }>;
  districtBreakdown: Array<{
    district: string;
    state: string;
    users_count: number;
    agri_listings: number;
    hh_listings: number;
    pickups_count: number;
    centres_count: number;
    facilities_count: number;
  }>;
  wasteByCategory: Array<{ category: string; total_kg: number }>;
  agriCount: number;
  reuseCompletedCount: number;
  marketplaceListings: Array<{
    id: string;
    listing_type: 'household' | 'agricultural';
    title: string;
    category: string;
    district: string;
    state: string;
    status: string;
    is_demo: number;
    owner_name: string;
  }>;
  pickupsList: Array<{
    id: string;
    booking_type: string;
    waste_category: string;
    quantity: number;
    unit: string;
    district: string;
    state: string;
    status: string;
    vehicle_number: string;
    is_demo: number;
    requester_name: string;
  }>;
  centres: Array<{
    id: string;
    name: string;
    category: string;
    district: string;
    state: string;
    city: string;
    pincode: string;
    is_verified: number;
    is_demo: number;
  }>;
  healthcareFacilities: Array<{
    id: string;
    user_id: string;
    facility_name: string;
    facility_type: string;
    registration_number: string;
    district: string;
    state: string;
    authorization_status: string;
    is_demo: number;
  }>;
}

interface ComplaintRow {
  id: string;
  user_name: string;
  category: string;
  subject: string;
  message: string;
  status: string;
  admin_response: string;
  created_at: string;
}

const CENTRE_CATEGORIES = [
  'Plastic',
  'Agricultural processing facilities',
  'E-waste collection',
  'Paper recycling',
  'Glass recycling',
  'Metal recycling',
  'Composting',
  'Authorised biomedical waste treatment facilities',
];

export const AdminDashboardPage: React.FC = () => {
  const { user, language, showToast, t, tv, translateTexts } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [responseMap, setResponseMap] = useState<Record<string, string>>({});
  const [resetting, setResetting] = useState(false);
  const [activeTab, setActiveTab] = useState<'analytics' | 'moderation' | 'centres' | 'users'>('analytics');
  const [txMap, setTxMap] = useState<Record<string, string>>({});

  // Add Recycling Centre form with cascading Karnataka LocationSelector
  const [cName, setCName] = useState('');
  const [cCategory, setCCategory] = useState(CENTRE_CATEGORIES[0]);
  const [cAddress, setCAddress] = useState('');
  const [cLoc, setCLoc] = useState<LocationValue>({
    country: 'India',
    state: 'Karnataka',
    district: 'Mandya',
    taluk: 'Mandya',
    village: 'Mandya',
    pincode: '571401',
    lat: 12.5218,
    lng: 76.8951,
  });
  const [cLat, setCLat] = useState('12.5218');
  const [cLng, setCLng] = useState('76.8951');
  const [cPhone, setCPhone] = useState('');

  const loadAdmin = async () => {
    if (user?.role !== 'admin') return;
    try {
      const [ov, fb] = await Promise.all([
        apiFetch<AdminOverview>('/api/admin/overview'),
        apiFetch<{ items: ComplaintRow[] }>('/api/feedback'),
      ]);
      setData(ov);
      setComplaints(fb.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAdmin();
  }, [user]);

  useEffect(() => {
    if (cLoc.lat != null) setCLat(String(cLoc.lat));
    if (cLoc.lng != null) setCLng(String(cLoc.lng));
  }, [cLoc.lat, cLoc.lng]);

  useEffect(() => {
    if (language === 'en' || !data) {
      setTxMap({});
      return;
    }
    const texts: string[] = [
      ...data.pendingEvidence.flatMap((e) => [e.challenge_title, e.description]),
      ...complaints.flatMap((c) => [c.category, c.subject, c.message]),
    ];
    translateTexts(texts, 'admin').then(setTxMap);
  }, [language, data, complaints, translateTexts]);

  const tr = (text: string) => {
    if (!text) return '';
    if (language === 'en') return text;
    if (txMap[text] && txMap[text] !== text) return txMap[text];
    const d = tv(text);
    return d !== text ? d : txMap[text] || text;
  };

  if (user?.role !== 'admin') {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-red-700 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">{t('adminTitle')}</h1>
        <p className="text-sm text-slate-600">{t('loginRequiredNotice')}</p>
      </main>
    );
  }

  const verifyEvidence = async (subId: string, approved: boolean) => {
    try {
      await apiFetch(`/api/challenges/evidence/${subId}/verify`, {
        method: 'PUT',
        body: JSON.stringify({
          approved,
          verificationNote: approved ? 'Verified by Administrator' : 'Evidence unclear; please resubmit.',
        }),
      });
      showToast('success', t('actionSuccess'));
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const verifyUser = async (userId: string, verified: boolean) => {
    try {
      await apiFetch(`/api/admin/users/${userId}/verify`, {
        method: 'PUT',
        body: JSON.stringify({
          verified,
          authorizationStatus: verified ? 'Verified Authorized' : 'Pending Verification',
        }),
      });
      showToast('success', t('actionSuccess'));
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const moderateListing = async (type: 'household' | 'agricultural', id: string, status: 'Available' | 'Removed') => {
    try {
      await apiFetch(`/api/admin/listings/${type}/${id}/moderate`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      showToast('success', t('actionSuccess'));
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleAddCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/centres', {
        method: 'POST',
        body: JSON.stringify({
          name: cName,
          category: cCategory,
          address: cAddress,
          state: cLoc.state,
          district: cLoc.district,
          city: cLoc.village || cLoc.taluk || cLoc.district,
          pincode: cLoc.pincode || '560001',
          lat: Number(cLat),
          lng: Number(cLng),
          acceptedWaste: [cCategory],
          phone: cPhone || '',
          openingHours: '09:00 - 18:00',
        }),
      });
      showToast('success', t('actionSuccess'));
      setCName('');
      setCAddress('');
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const toggleCentreVerify = async (centreId: string, isVerified: boolean) => {
    try {
      await apiFetch(`/api/admin/centres/${centreId}/verify`, {
        method: 'PUT',
        body: JSON.stringify({ isVerified }),
      });
      showToast('success', t('actionSuccess'));
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const respondComplaint = async (id: string) => {
    try {
      await apiFetch(`/api/feedback/${id}/respond`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'Resolved',
          adminResponse: responseMap[id] || 'Reviewed and resolved.',
        }),
      });
      showToast('success', t('actionSuccess'));
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await apiFetch('/api/admin/reset-demo', { method: 'POST' });
      showToast('success', t('actionSuccess'));
      loadAdmin();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setResetting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadCsv('/api/admin/report.csv', 'waste-to-worth-environmental-report.csv');
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('navAdmin')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('adminTitle')}</h1>
          <p className="text-xs text-slate-600 mt-1">{t('adminSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" /> {t('adminDownloadCsvBtn')}
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDemo}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-[#DDE3DC] hover:border-red-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
            <span>{t('adminResetDemoBtn')}</span>
          </button>
        </div>
      </div>

      {/* 4-Tab Navigation */}
      <div className="inline-flex flex-wrap p-1 bg-white border border-[#DDE3DC] rounded-xl gap-1">
        {([
          { id: 'analytics', label: t('adminDistrictsTab') },
          { id: 'moderation', label: `${t('adminEvidenceTab')} (${data?.pendingEvidence.length ?? 0})` },
          { id: 'centres', label: `${t('adminCentresTab')} & ${t('adminBioTab')} (${data?.centres.length ?? 0})` },
          { id: 'users', label: `${t('adminUsersTab')} (${data?.allUsers.length ?? 0})` },
        ] as const).map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setActiveTab(tabItem.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              activeTab === tabItem.id ? 'bg-[#14532D] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DDE3DC] rounded-xl p-4">
              <div className="text-xs text-slate-500">{t('registeredUsers')}</div>
              <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">{data?.allUsers.length ?? 0}</div>
            </div>
            <div className="bg-white border border-[#DDE3DC] rounded-xl p-4">
              <div className="text-xs text-slate-500">{t('adminAgriCol')}</div>
              <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">{data?.agriCount ?? 0}</div>
            </div>
            <div className="bg-white border border-[#DDE3DC] rounded-xl p-4">
              <div className="text-xs text-slate-500">{t('challengesPendingReview')}</div>
              <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">{data?.pendingEvidence.length ?? 0}</div>
            </div>
            <div className="bg-white border border-[#DDE3DC] rounded-xl p-4">
              <div className="text-xs text-slate-500">{t('completedActivities')}</div>
              <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">{data?.reuseCompletedCount ?? 0}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('accountRole')}</h2>
              <div className="space-y-2">
                {(data?.usersByRole || []).map((r) => (
                  <div key={r.role} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">{tv(r.role)}</span>
                    <span className="font-bold tabular-nums text-[#14532D]">{r.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('categoryChartTitle')}</h2>
              <div className="space-y-2">
                {(data?.wasteByCategory || []).map((w) => (
                  <div key={w.category} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">{tv(w.category)}</span>
                    <span className="font-bold tabular-nums text-[#14532D]">{w.total_kg} kg</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('adminPickupsTab')}</h2>
              <div className="space-y-2">
                {(data?.pickupsByService || []).map((p, idx) => (
                  <div key={`${p.booking_type}-${p.status}-${idx}`} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">
                      {p.booking_type === 'agricultural' ? t('pickupAgriTab') : t('pickupHouseholdTab')} · {tv(p.status)}
                    </span>
                    <span className="font-bold tabular-nums text-[#14532D]">{p.count}</span>
                  </div>
                ))}
                {(data?.biomedicalByStatus || []).map((b) => (
                  <div key={`bio-${b.status}`} className="flex items-center justify-between text-xs border-t border-slate-100 pt-1">
                    <span className="text-red-800 font-medium">
                      {t('navBiomedical')} · {tv(b.status)}
                    </span>
                    <span className="font-bold tabular-nums text-red-800">{b.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Karnataka & National District-Wise Breakdown */}
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminDistrictAnalyticsTitle')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('adminDistrictCol')}</th>
                    <th className="py-2 pr-3 text-right">{t('adminUsersCol')}</th>
                    <th className="py-2 pr-3 text-right">{t('adminAgriCol')}</th>
                    <th className="py-2 pr-3 text-right">{t('adminPickupsCol')}</th>
                    <th className="py-2 pr-3 text-right">{t('adminCentresCol')}</th>
                    <th className="py-2 text-right">{t('adminBioCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.districtBreakdown || []).map((d) => (
                    <tr key={`${d.district}-${d.state}`} className="border-b border-slate-100 hover:bg-[#F7F6F2]">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {d.district} <span className="text-xs text-slate-500">({d.state})</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{d.users_count}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{d.agri_listings}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-[#14532D]">{d.pickups_count}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{d.centres_count}</td>
                      <td className="py-2.5 text-right tabular-nums">{d.facilities_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'moderation' && (
        <div className="space-y-6">
          {/* Challenge Evidence Verification */}
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminEvidenceTab')}</h2>
            {!data?.pendingEvidence.length ? (
              <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
            ) : (
              <div className="space-y-3">
                {data.pendingEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-slate-900">
                        {tr(ev.challenge_title)} · {ev.user_name}
                      </div>
                      <p className="text-xs text-slate-700">{tr(ev.description)}</p>
                      <div className="text-[11px] text-slate-500 tabular-nums">{formatIndianDate(ev.submitted_at)}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => verifyEvidence(ev.id, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> {t('acceptAction')}
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyEvidence(ev.id, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-red-200 text-red-700 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> {t('rejectAction')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Marketplace & Agri Listing Moderation */}
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminMarketTab')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('itemTitle')}</th>
                    <th className="py-2 pr-3">{t('categoryLabel')}</th>
                    <th className="py-2 pr-3">{t('locationLabel')}</th>
                    <th className="py-2 pr-3">{t('myOrdersTab')}</th>
                    <th className="py-2 text-right">{t('confirmBtn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.marketplaceListings || []).map((l) => (
                    <tr key={`${l.listing_type}-${l.id}`} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">{l.title}</div>
                        <div className="text-xs text-slate-500">
                          {l.owner_name}
                          {l.is_demo ? ` · ${t('demoLabel')}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        {l.listing_type === 'agricultural' ? t('navAgriMarket') : t('navHouseholdMarket')} · {tv(l.category)}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {l.district}, {l.state}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-[#14532D]">{tv(l.status)}</td>
                      <td className="py-2.5 text-right space-x-2">
                        {l.status !== 'Removed' ? (
                          <button
                            type="button"
                            onClick={() => moderateListing(l.listing_type, l.id, 'Removed')}
                            className="px-3 py-1 border border-red-200 text-red-700 text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {t('deleteListing')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => moderateListing(l.listing_type, l.id, 'Available')}
                            className="px-3 py-1 border border-[#DDE3DC] text-[#14532D] text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {t('acceptAction')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Pickup Operations Monitor */}
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminPickupsTab')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('wasteCategoryLabel')}</th>
                    <th className="py-2 pr-3">{t('requesterNameLabel')}</th>
                    <th className="py-2 pr-3">{t('locationLabel')}</th>
                    <th className="py-2 pr-3">{t('vehicleNumberLabel')}</th>
                    <th className="py-2 text-right">{t('myPickupBookings')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.pickupsList || []).map((p) => (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 text-xs">
                        <span className="font-mono font-semibold text-[#14532D] mr-1.5">{p.id}</span>
                        <span>
                          {p.booking_type === 'agricultural' ? t('pickupAgriTab') : t('pickupHouseholdTab')} · {tv(p.waste_category)} ({p.quantity}{' '}
                          {tv(p.unit)})
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-700">{p.requester_name}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {p.district}, {p.state}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">{p.vehicle_number || '—'}</td>
                      <td className="py-2.5 text-right text-xs font-semibold text-[#15803D]">{tv(p.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'centres' && (
        <div className="space-y-6">
          {/* Add Verified Recycling Centre using LocationSelector */}
          <form onSubmit={handleAddCentre} className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Plus className="w-4 h-4 text-[#14532D]" /> {t('adminAddCentreTitle')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('itemTitle')} *</label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('categoryLabel')} *</label>
                <select
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                >
                  {CENTRE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {tv(cat)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('phoneLabel')}</label>
                <input
                  type="text"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            <LocationSelector
              value={cLoc}
              onChange={setCLoc}
              showCountry
              showTaluk
              showVillage
              showPincode
              showGps
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('houseAddressLabel')} *</label>
                <input
                  type="text"
                  required
                  value={cAddress}
                  onChange={(e) => setCAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Lat *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={cLat}
                  onChange={(e) => setCLat(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Lng *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={cLng}
                  onChange={(e) => setCLng(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            <button type="submit" className="px-4 py-2 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
              {t('adminAddCentreTitle')}
            </button>
          </form>

          {/* Centres Table */}
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminCentresTab')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('fullName')}</th>
                    <th className="py-2 pr-3">{t('categoryLabel')}</th>
                    <th className="py-2 pr-3">{t('locationLabel')}</th>
                    <th className="py-2 pr-3">{t('verifiedLabel')}</th>
                    <th className="py-2 text-right">{t('confirmBtn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.centres || []).map((c) => (
                    <tr key={c.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{c.name}</td>
                      <td className="py-2.5 pr-3 text-xs">{tv(c.category)}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {c.city}, {c.district}, {c.state}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-[#15803D]">
                        {c.is_verified ? t('centresVerifiedBadge') : t('centresDemoBadge')}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleCentreVerify(c.id, !c.is_verified)}
                          className="px-3 py-1 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#EEF2ED] cursor-pointer"
                        >
                          {c.is_verified ? t('rejectAction') : t('adminVerifyBtn')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Healthcare Facilities Verification */}
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminBioTab')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('bioFacilityName')}</th>
                    <th className="py-2 pr-3">{t('bioRegNumber')}</th>
                    <th className="py-2 pr-3">{t('locationLabel')}</th>
                    <th className="py-2 pr-3">{t('verifiedLabel')}</th>
                    <th className="py-2 text-right">{t('confirmBtn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.healthcareFacilities || []).map((f) => (
                    <tr key={f.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {f.facility_name}
                        {f.is_demo ? <span className="text-xs text-amber-700 ml-1.5">· {t('demoLabel')}</span> : null}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{f.registration_number}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {f.district}, {f.state}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-[#14532D]">{tv(f.authorization_status)}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => verifyUser(f.user_id, f.authorization_status !== 'Verified Authorized')}
                          className="px-3 py-1 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#EEF2ED] cursor-pointer"
                        >
                          {f.authorization_status === 'Verified Authorized' ? t('rejectAction') : t('adminVerifyBtn')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('adminUsersTab')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('fullName')}</th>
                    <th className="py-2 pr-3">{t('accountRole')}</th>
                    <th className="py-2 pr-3">{t('locationLabel')}</th>
                    <th className="py-2 pr-3">{t('verifiedLabel')}</th>
                    <th className="py-2 text-right">{t('confirmBtn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.allUsers || []).map((u) => (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-500">
                          {u.email}
                          {u.is_demo ? ` · ${t('demoLabel')}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">{tv(u.role)}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {u.district}, {u.state}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-medium text-[#15803D]">
                        {u.verified ? t('verifiedLabel') : tv('Pending Verification')} ({tv(u.authorization_status)})
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => verifyUser(u.id, !u.verified)}
                          className="px-3 py-1 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-700 hover:bg-[#EEF2ED] cursor-pointer"
                        >
                          {u.verified ? t('rejectAction') : t('adminVerifyBtn')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('feedbackTab')}</h2>
              {complaints.length === 0 ? (
                <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
              ) : (
                complaints.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-2 text-xs">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>
                        {tr(c.subject)} ({c.user_name})
                      </span>
                      <span className="text-[#15803D]">{tv(c.status)}</span>
                    </div>
                    <p className="text-slate-700">{tr(c.message)}</p>
                    {c.status !== 'Resolved' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder={t('feedbackMessage')}
                          value={responseMap[c.id] || ''}
                          onChange={(e) => setResponseMap((p) => ({ ...p, [c.id]: e.target.value }))}
                          className="flex-1 px-2.5 py-1 border border-[#DDE3DC] rounded-lg bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => respondComplaint(c.id)}
                          className="px-3 py-1 bg-[#14532D] text-white font-semibold rounded-lg cursor-pointer"
                        >
                          {t('confirmBtn')}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>

            <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('adminAuditTab')}</h2>
              <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
                {(data?.auditLogs || []).map((log) => (
                  <div key={log.id} className="py-1.5 border-b border-slate-100 flex justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[#14532D]">{log.action}</span>
                      <span className="text-slate-600 ml-2">
                        {log.entity_type} · {log.details}
                      </span>
                    </div>
                    <span className="text-slate-400 tabular-nums shrink-0">{log.created_at.slice(11, 19)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
};
