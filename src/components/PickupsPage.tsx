import React, { useEffect, useMemo, useState } from 'react';
import { Truck, ShieldAlert, CheckCircle2, Sprout, Home, Star, Camera, Stethoscope, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile, formatIndianDate } from '../utils/api';
import { LocationSelector } from './LocationSelector';
import { AGRI_CATEGORIES, HOUSEHOLD_PICKUP_CATEGORIES, PICKUP_UNITS } from '../i18n/translations';
import { getDistrictNamesForState } from '../data/locations';
import type { CollectorProfile, PickupBooking } from '../types';

const ALL_STATUSES = [
  'All',
  'Pending',
  'Accepted',
  'Vehicle Assigned',
  'Collector Assigned',
  'On the Way',
  'Collected',
  'Completed',
  'Cancelled',
];

const AGRI_STEPS = ['Pending', 'Accepted', 'Vehicle Assigned', 'On the Way', 'Collected', 'Completed'];
const HH_STEPS = ['Pending', 'Accepted', 'Collector Assigned', 'On the Way', 'Collected', 'Completed'];

function getStepIndex(steps: string[], status: string): number {
  if (status === 'Vehicle Assigned' || status === 'Collector Assigned') return 2;
  const idx = steps.indexOf(status);
  return idx >= 0 ? idx : 0;
}

export const PickupsPage: React.FC = () => {
  const { user, isOffline, setAuthModalOpen, setRoute, showToast, t, tv } = useApp();
  const [activeService, setActiveService] = useState<'agricultural' | 'household' | 'healthcare'>(
    user?.role === 'farmer' || user?.role === 'agricultural_collector'
      ? 'agricultural'
      : user?.role === 'healthcare_facility' || user?.role === 'biomedical_collector' || user?.role === 'treatment_facility'
      ? 'healthcare'
      : 'household'
  );

  const [bookings, setBookings] = useState<PickupBooking[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('');
  const [assignedOnly, setAssignedOnly] = useState(false);
  const [collectorDistrictsInfo, setCollectorDistrictsInfo] = useState('');

  // Form fields (strictly separated per service)
  const [requesterName, setRequesterName] = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '+91 ');
  const [wasteCategory, setWasteCategory] = useState<string>(
    activeService === 'agricultural' ? AGRI_CATEGORIES[3] : HOUSEHOLD_PICKUP_CATEGORIES[0]
  );
  const [quantity, setQuantity] = useState('50');
  const [unit, setUnit] = useState<string>('Kilograms');
  const [state, setState] = useState(user?.state || 'Karnataka');
  const [district, setDistrict] = useState(user?.district || 'Mandya');
  const [taluk, setTaluk] = useState(user?.taluk || '');
  const [village, setVillage] = useState(user?.village || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [address, setAddress] = useState(user?.address || '');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [preferredTime, setPreferredTime] = useState('09:00 - 12:00');
  const [instructions, setInstructions] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  // Collector controls & profile
  const [vehicleMap, setVehicleMap] = useState<Record<string, string>>({});
  const [actualQtyMap, setActualQtyMap] = useState<Record<string, string>>({});
  const [proofUrlMap, setProofUrlMap] = useState<Record<string, string>>({});
  const [collectorProfile, setCollectorProfile] = useState<CollectorProfile | null>(null);
  const [cVehicleType, setCVehicleType] = useState('Pickup Van');
  const [cVehicleNum, setCVehicleNum] = useState('');
  const [cServiceDistricts, setCServiceDistricts] = useState('');
  const [cLicenseId, setCLicenseId] = useState('');
  const [addDistrictChoice, setAddDistrictChoice] = useState('Mandya');

  // Rating controls for completed pickups
  const [ratingMap, setRatingMap] = useState<Record<string, number>>({});
  const [ratingCommentMap, setRatingCommentMap] = useState<Record<string, string>>({});

  const isCollector =
    user?.role === 'waste_collector' || user?.role === 'agricultural_collector' || user?.role === 'admin';
  const isBioRole =
    user && ['healthcare_facility', 'biomedical_collector', 'treatment_facility', 'admin'].includes(user.role);

  const karnatakaDistricts = useMemo(() => getDistrictNamesForState('Karnataka'), []);

  useEffect(() => {
    if (user) {
      if (!requesterName) setRequesterName(user.name || '');
      if (!contactPhone || contactPhone === '+91 ') setContactPhone(user.phone || '+91 ');
      if (user.state) setState(user.state);
      if (user.district) setDistrict(user.district);
      if (user.taluk) setTaluk(user.taluk);
      if (user.village) setVillage(user.village);
      if (user.pincode) setPincode(user.pincode);
      if (user.address && !address) setAddress(user.address);
    }
  }, [user]);

  useEffect(() => {
    if (activeService === 'agricultural') {
      setWasteCategory(AGRI_CATEGORIES[3]);
      setCatFilter('All');
    } else if (activeService === 'household') {
      setWasteCategory(HOUSEHOLD_PICKUP_CATEGORIES[0]);
      setCatFilter('All');
    }
  }, [activeService]);

  const loadBookings = async () => {
    if (!user || activeService === 'healthcare') return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('bookingType', activeService);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (catFilter !== 'All') params.set('wasteCategory', catFilter);
      if (districtFilter.trim()) params.set('district', districtFilter.trim());
      if (assignedOnly) params.set('assignedOnly', 'true');
      const res = await apiFetch<{ bookings: PickupBooking[]; collectorServiceDistricts?: string }>(
        `/api/pickups?${params.toString()}`
      );
      setBookings(res.bookings);
      if (res.collectorServiceDistricts !== undefined) {
        setCollectorDistrictsInfo(res.collectorServiceDistricts);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const loadCollectorProfile = async () => {
    if (!user || !isCollector) return;
    try {
      const res = await apiFetch<{ profile: CollectorProfile | null }>('/api/collector/profile');
      if (res.profile) {
        setCollectorProfile(res.profile);
        setCVehicleType(res.profile.vehicle_type || 'Pickup Van');
        setCVehicleNum(res.profile.vehicle_number || '');
        setCServiceDistricts(res.profile.service_districts || '');
        setCLicenseId(res.profile.license_id || '');
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadBookings();
  }, [user, activeService, statusFilter, catFilter, assignedOnly, districtFilter]);

  useEffect(() => {
    loadCollectorProfile();
  }, [user]);

  const handlePhoto = async (file: File) => {
    if (!user) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.7);
      const res = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: compressed.dataUrl }),
      });
      setPhotoUrl(res.url);
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleProofPhoto = async (bookingId: string, file: File) => {
    try {
      const compressed = await compressImageFile(file, 900, 0.7);
      const res = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: compressed.dataUrl }),
      });
      setProofUrlMap((prev) => ({ ...prev, [bookingId]: res.url }));
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (activeService === 'healthcare') return;
    try {
      const res = await apiFetch<{ booking: PickupBooking }>('/api/pickups', {
        method: 'POST',
        body: JSON.stringify({
          bookingType: activeService,
          requesterName: requesterName || user.name,
          wasteCategory,
          quantity: Number(quantity),
          unit,
          photoUrl,
          address,
          state,
          district,
          taluk,
          village,
          pincode,
          lat,
          lng,
          preferredDate,
          preferredTime: activeService === 'household' ? preferredTime : '09:00 - 12:00',
          contactPhone,
          instructions,
        }),
      });
      showToast('success', `${t('bookPickupBtn')}: ${res.booking.id}`);
      setInstructions('');
      setPhotoUrl('');
      loadBookings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/pickups/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          vehicleNumber: vehicleMap[id] || collectorProfile?.vehicle_number || '',
          actualQuantity: actualQtyMap[id] ? Number(actualQtyMap[id]) : undefined,
          proofUrl: proofUrlMap[id] || '',
        }),
      });
      showToast('success', `${id} → ${tv(status)}`);
      loadBookings();
      loadCollectorProfile();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const saveCollectorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ profile: CollectorProfile }>('/api/collector/profile', {
        method: 'PUT',
        body: JSON.stringify({
          vehicleType: cVehicleType,
          vehicleNumber: cVehicleNum,
          serviceDistricts: cServiceDistricts,
          licenseId: cLicenseId,
        }),
      });
      setCollectorProfile(res.profile);
      setCollectorDistrictsInfo(res.profile.service_districts || '');
      showToast('success', t('actionSuccess'));
      loadBookings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const addDistrictToCollector = () => {
    if (!addDistrictChoice) return;
    const current = cServiceDistricts
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.includes(addDistrictChoice)) {
      setCServiceDistricts([...current, addDistrictChoice].join(', '));
    }
  };

  const submitPickupRating = async (bookingId: string) => {
    const rating = ratingMap[bookingId] || 5;
    try {
      await apiFetch(`/api/pickups/${bookingId}/rate`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          comment: ratingCommentMap[bookingId] || '',
        }),
      });
      showToast('success', t('actionSuccess'));
      loadBookings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const categoryOptions = activeService === 'agricultural' ? AGRI_CATEGORIES : HOUSEHOLD_PICKUP_CATEGORIES;
  const workflowSteps = activeService === 'agricultural' ? AGRI_STEPS : HH_STEPS;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold text-[#15803D]">{t('selectPickupService')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('pickupsPageTitle')}</h1>
        <p className="text-sm text-slate-600 max-w-3xl">{t('pickupsPageSubtitle')}</p>
      </div>

      {/* THREE SEPARATE LARGE SERVICE CARDS */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label={t('selectPickupService')}>
        {/* Card 1: Agricultural */}
        <button
          type="button"
          onClick={() => setActiveService('agricultural')}
          className={`text-left p-5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-3 ${
            activeService === 'agricultural'
              ? 'bg-[#14532D] text-white border-[#14532D] shadow-md'
              : 'bg-white text-slate-900 border-[#DDE3DC] hover:border-[#14532D]'
          }`}
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
              <Sprout className={`w-5 h-5 ${activeService === 'agricultural' ? 'text-amber-300' : 'text-[#14532D]'}`} />
            </div>
            <h2 className="text-base sm:text-lg font-bold">{t('pickupCardAgriTitle')}</h2>
            <p className={`text-xs leading-relaxed ${activeService === 'agricultural' ? 'text-emerald-100' : 'text-slate-600'}`}>
              {t('pickupCardAgriDesc')}
            </p>
          </div>
          <div className={`text-[11px] font-medium pt-2 border-t ${activeService === 'agricultural' ? 'border-white/20 text-emerald-100' : 'border-slate-200 text-slate-500'}`}>
            {t('pickupCardAgriWorkflow')}
          </div>
        </button>

        {/* Card 2: Household */}
        <button
          type="button"
          onClick={() => setActiveService('household')}
          className={`text-left p-5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-3 ${
            activeService === 'household'
              ? 'bg-[#14532D] text-white border-[#14532D] shadow-md'
              : 'bg-white text-slate-900 border-[#DDE3DC] hover:border-[#14532D]'
          }`}
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
              <Home className={`w-5 h-5 ${activeService === 'household' ? 'text-emerald-200' : 'text-[#14532D]'}`} />
            </div>
            <h2 className="text-base sm:text-lg font-bold">{t('pickupCardHouseholdTitle')}</h2>
            <p className={`text-xs leading-relaxed ${activeService === 'household' ? 'text-emerald-100' : 'text-slate-600'}`}>
              {t('pickupCardHouseholdDesc')}
            </p>
          </div>
          <div className={`text-[11px] font-medium pt-2 border-t ${activeService === 'household' ? 'border-white/20 text-emerald-100' : 'border-slate-200 text-slate-500'}`}>
            {t('pickupCardHouseholdWorkflow')}
          </div>
        </button>

        {/* Card 3: Healthcare / Biomedical */}
        <button
          type="button"
          onClick={() => setActiveService('healthcare')}
          className={`text-left p-5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-3 ${
            activeService === 'healthcare'
              ? 'bg-red-900 text-white border-red-900 shadow-md'
              : 'bg-white text-slate-900 border-red-200 hover:border-red-700'
          }`}
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 flex items-center justify-center">
              <Stethoscope className={`w-5 h-5 ${activeService === 'healthcare' ? 'text-red-200' : 'text-red-700'}`} />
            </div>
            <h2 className="text-base sm:text-lg font-bold">{t('pickupCardBioTitle')}</h2>
            <p className={`text-xs leading-relaxed ${activeService === 'healthcare' ? 'text-red-100' : 'text-slate-600'}`}>
              {t('pickupCardBioDesc')}
            </p>
          </div>
          <div className={`text-[11px] font-medium pt-2 border-t ${activeService === 'healthcare' ? 'border-white/20 text-red-100' : 'border-red-100 text-red-700'}`}>
            {t('pickupCardBioWorkflow')}
          </div>
        </button>
      </section>

      {/* CARD 3 VIEW: DEDICATED HEALTHCARE / BIOMEDICAL SERVICE HANDOFF */}
      {activeService === 'healthcare' ? (
        <section className="bg-white border border-red-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-red-950">{t('bioWarningTitle')}</h2>
              <p className="text-sm text-red-900 leading-relaxed">{t('bioSafetyBanner')}</p>
              <p className="text-xs font-medium text-slate-700">{t('bioRulesStandard')}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                {isBioRole ? t('bioSegregationTitle') : t('bioRestrictedTitle')}
              </p>
              <p className="text-xs text-slate-600">
                {isBioRole ? t('bioPendingVerifyNote') : t('bioRestrictedNotice')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRoute('biomedical')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-800 hover:bg-red-900 text-white text-xs sm:text-sm font-semibold rounded-xl cursor-pointer"
              >
                {t('openBioPortalBtn')} <ArrowRight className="w-4 h-4" />
              </button>
              {!isBioRole && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2.5 border border-[#DDE3DC] bg-white text-slate-800 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer"
                >
                  {t('signIn')}
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Safety Separation Banner */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs sm:text-sm text-amber-950">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{t('hhNoBiomedicalWarning')}</span>
          </div>

          {/* Collector Vehicle & Karnataka Service Districts Profile */}
          {isCollector && user && (
            <form onSubmit={saveCollectorProfile} className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t('myDistrictsConfig')}</h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {collectorProfile?.completed_count ?? 0} · {collectorProfile?.rating_avg ?? 5.0} / 5
                  </p>
                </div>
                <button type="submit" className="px-4 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer">
                  {t('updateDistrictsBtn')}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioVehicleAssign')}</label>
                  <select
                    value={cVehicleType}
                    onChange={(e) => setCVehicleType(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                  >
                    <option value="Pickup Van">Pickup Van</option>
                    <option value="Tractor Trolley">Tractor Trolley</option>
                    <option value="Auto Tipper">Auto Tipper</option>
                    <option value="Mini Truck">Mini Truck</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('vehicleNumberLabel')}</label>
                  <input
                    type="text"
                    value={cVehicleNum}
                    onChange={(e) => setCVehicleNum(e.target.value)}
                    placeholder="KA-11-TR-2211"
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('myDistrictsConfig')}</label>
                  <input
                    type="text"
                    value={cServiceDistricts}
                    onChange={(e) => setCServiceDistricts(e.target.value)}
                    placeholder="Mandya, Mysuru, Ramanagara"
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                  />
                  <div className="mt-1.5 flex gap-1">
                    <select
                      value={addDistrictChoice}
                      onChange={(e) => setAddDistrictChoice(e.target.value)}
                      className="flex-1 px-2 py-1 border border-[#DDE3DC] rounded text-xs bg-white"
                    >
                      {karnatakaDistricts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addDistrictToCollector}
                      className="px-2 py-1 bg-[#EEF2ED] text-[#14532D] rounded text-xs font-semibold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioRegNumber')}</label>
                  <input
                    type="text"
                    value={cLicenseId}
                    onChange={(e) => setCLicenseId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                  />
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* SEPARATE BOOKING FORM FOR ACTIVE SERVICE */}
            <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                {activeService === 'agricultural' ? t('pickupAgriTab') : t('pickupHouseholdTab')}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {activeService === 'agricultural' ? t('farmerNameLabel') : t('requesterNameLabel')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={requesterName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('mobileNumberLabel')} *</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('wasteCategoryLabel')} *</label>
                  <select
                    value={wasteCategory}
                    onChange={(e) => setWasteCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>{tv(c)}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {activeService === 'agricultural' ? t('availableQtyLabel') : t('estimatedQtyLabel')} *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('measurementUnitLabel')}</label>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full px-2 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                    >
                      {PICKUP_UNITS.map((u) => (
                        <option key={u} value={u}>{tv(u)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <LocationSelector
                value={{
                  country: 'India',
                  state,
                  district,
                  taluk,
                  village,
                  pincode,
                  lat,
                  lng,
                }}
                onChange={(loc) => {
                  setState(loc.state);
                  setDistrict(loc.district);
                  setTaluk(loc.taluk);
                  setVillage(loc.village);
                  setPincode(loc.pincode);
                  setLat(loc.lat ?? null);
                  setLng(loc.lng ?? null);
                }}
                showCountry
                showTaluk
                showVillage
                showPincode
                showGps
                required
              />

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {activeService === 'agricultural' ? t('farmAddressLabel') : t('houseAddressLabel')} *
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('preferredDateLabel')} *</label>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
                  />
                </div>
                {activeService === 'household' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('preferredTimeLabel')}</label>
                    <select
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className="w-full px-2 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                    >
                      <option value="08:00 - 11:00">08:00 - 11:00</option>
                      <option value="09:00 - 12:00">09:00 - 12:00</option>
                      <option value="14:00 - 17:00">14:00 - 17:00</option>
                      <option value="17:00 - 19:00">17:00 - 19:00</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('additionalInstructionsLabel')}</label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('wastePhotoLabel')}</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handlePhoto(e.target.files[0])}
                  className="text-xs w-full"
                />
              </div>

              <button
                type="submit"
                disabled={isOffline}
                className="w-full py-3 bg-[#14532D] hover:bg-[#166534] text-white font-semibold rounded-xl text-sm cursor-pointer disabled:opacity-50"
              >
                {user ? t('bookPickupBtn') : t('signIn')}
              </button>
            </form>

            {/* BOOKINGS TRACKER & COLLECTOR QUEUE (STRICTLY SEPARATED PER SERVICE) */}
            <div className="lg:col-span-7 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {isCollector ? t('collectorDispatchTitle') : t('myPickupBookings')}
                  </h2>
                  <p className="text-xs text-[#15803D] font-semibold">
                    {activeService === 'agricultural' ? t('pickupAgriTab') : t('pickupHouseholdTab')}
                  </p>
                </div>
                {user && (
                  <div className="flex flex-wrap items-center gap-2">
                    {isCollector && collectorDistrictsInfo && (
                      <button
                        type="button"
                        onClick={() => setAssignedOnly((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          assignedOnly
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-[#14532D] border-[#DDE3DC]'
                        }`}
                      >
                        {assignedOnly ? t('showAssignedOnly') : t('showAllDistricts')}
                      </button>
                    )}
                    <span className="text-xs text-slate-500">{tv(user.role)}</span>
                  </div>
                )}
              </div>

              {/* Filter Strip */}
              {user && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>{st === 'All' ? t('allCategories') : tv(st)}</option>
                    ))}
                  </select>
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                  >
                    <option value="All">{t('allCategories')}</option>
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>{tv(c)}</option>
                    ))}
                  </select>
                  <select
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                  >
                    <option value="">{t('allDistricts')}</option>
                    {karnatakaDistricts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              )}

              {!user ? (
                <div className="py-10 text-center space-y-3">
                  <Truck className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm text-slate-600">{t('loginRequiredNotice')}</p>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-4 py-2 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {t('signIn')}
                  </button>
                </div>
              ) : loading ? (
                <p className="text-sm text-slate-500 py-6">{t('loadingLabel')}</p>
              ) : bookings.length === 0 ? (
                <p className="text-sm text-slate-500 py-6">{t('noBookingsFound')}</p>
              ) : (
                <div className="space-y-3">
                  {bookings.map((b) => {
                    const stepIdx = getStepIndex(workflowSteps, b.status);
                    return (
                      <div key={b.id} className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-bold text-slate-900">
                            <span className="font-mono text-xs text-[#14532D] mr-2 tabular-nums">{b.id}</span>
                            {tv(b.waste_category)} (<span className="tabular-nums">{b.quantity}</span> {tv(b.unit)})
                          </div>
                          <span className="text-xs font-semibold text-[#15803D]">
                            {tv(b.status)}
                            {b.is_demo ? ` · ${t('demoLabel')}` : ''}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 space-y-0.5">
                          <div>
                            {b.requester_name || ''} · {b.address}
                            {b.taluk ? `, ${b.taluk}` : ''}, {b.district}, {b.state}
                            {b.pincode ? ` - ${b.pincode}` : ''}
                          </div>
                          <div className="tabular-nums">
                            {formatIndianDate(b.preferred_date)} {activeService === 'household' ? `(${b.preferred_time})` : ''} · {b.contact_phone}
                          </div>
                          {b.instructions && <div className="text-slate-500">{b.instructions}</div>}
                        </div>

                        {/* 6-step visual status progress bar */}
                        {b.status !== 'Cancelled' && (
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 pt-1">
                            {workflowSteps.map((st, idx) => (
                              <div
                                key={st}
                                className={`text-[10px] py-1 px-1.5 rounded text-center font-medium truncate ${
                                  idx <= stepIdx
                                    ? 'bg-[#14532D] text-white'
                                    : 'bg-white border border-[#DDE3DC] text-slate-400'
                                }`}
                                title={tv(st)}
                              >
                                {tv(st)}
                              </div>
                            ))}
                          </div>
                        )}

                        {(b.vehicle_number || b.actual_quantity) && (
                          <div className="text-xs text-[#14532D] font-medium tabular-nums">
                            {b.vehicle_number ? `${t('vehicleNumberLabel')}: ${b.vehicle_number}` : ''}
                            {b.collector_name ? ` (${b.collector_name})` : ''}
                            {b.actual_quantity ? ` · ${t('actualCollectedQtyLabel')}: ${b.actual_quantity} ${tv(b.unit)}` : ''}
                          </div>
                        )}

                        {b.proof_url && (
                          <img
                            src={b.proof_url}
                            alt={b.id}
                            className="h-20 w-32 object-cover rounded-lg border border-[#DDE3DC]"
                          />
                        )}

                        {/* Collector Action Controls */}
                        {isCollector && b.status !== 'Completed' && b.status !== 'Cancelled' && (
                          <div className="pt-2 border-t border-[#DDE3DC] flex flex-wrap items-center gap-2">
                            {b.status === 'Pending' && (
                              <button
                                type="button"
                                onClick={() => updateStatus(b.id, 'Accepted')}
                                className="px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                {tv('Accepted')}
                              </button>
                            )}
                            {(b.status === 'Accepted' || b.status === 'Pending') && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  placeholder={collectorProfile?.vehicle_number || t('vehicleNumberLabel')}
                                  value={vehicleMap[b.id] || ''}
                                  onChange={(e) => setVehicleMap((p) => ({ ...p, [b.id]: e.target.value }))}
                                  className="px-2.5 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateStatus(
                                      b.id,
                                      activeService === 'agricultural' ? 'Vehicle Assigned' : 'Collector Assigned'
                                    )
                                  }
                                  className="px-3 py-1.5 bg-[#EEF2ED] text-[#14532D] text-xs font-semibold rounded-lg cursor-pointer"
                                >
                                  {activeService === 'agricultural' ? tv('Vehicle Assigned') : tv('Collector Assigned')}
                                </button>
                              </div>
                            )}
                            {(b.status === 'Vehicle Assigned' || b.status === 'Collector Assigned') && (
                              <button
                                type="button"
                                onClick={() => updateStatus(b.id, 'On the Way')}
                                className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                {tv('On the Way')}
                              </button>
                            )}
                            {(b.status === 'On the Way' ||
                              b.status === 'Vehicle Assigned' ||
                              b.status === 'Collector Assigned') && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="number"
                                  placeholder={t('actualCollectedQtyLabel')}
                                  value={actualQtyMap[b.id] || ''}
                                  onChange={(e) => setActualQtyMap((p) => ({ ...p, [b.id]: e.target.value }))}
                                  className="w-28 px-2.5 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateStatus(b.id, 'Collected')}
                                  className="px-3 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                                >
                                  {tv('Collected')}
                                </button>
                              </div>
                            )}
                            {(b.status === 'Collected' || b.status === 'On the Way') && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <label className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#DDE3DC] bg-white rounded-lg text-xs text-slate-700 cursor-pointer">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>{proofUrlMap[b.id] ? '✓' : t('wastePhotoLabel')}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => e.target.files?.[0] && handleProofPhoto(b.id, e.target.files[0])}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => updateStatus(b.id, 'Completed')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#15803D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('completeAction')}
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Requester Rating for Completed Pickups */}
                        {b.status === 'Completed' && (
                          <div className="pt-2 border-t border-[#DDE3DC] text-xs">
                            {b.service_rating ? (
                              <div className="text-[#14532D] font-medium flex items-center gap-1.5">
                                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                <span className="tabular-nums">
                                  {t('ratedLabel')}: {b.service_rating}/5
                                  {b.service_rating_comment ? ` · "${b.service_rating_comment}"` : ''}
                                </span>
                              </div>
                            ) : b.user_id === user.id ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-700">{t('ratePickupTitle')}:</span>
                                <div className="flex items-center gap-0.5">
                                  {[1, 2, 3, 4, 5].map((starVal) => (
                                    <button
                                      key={starVal}
                                      type="button"
                                      onClick={() => setRatingMap((p) => ({ ...p, [b.id]: starVal }))}
                                      className="p-0.5 cursor-pointer"
                                    >
                                      <Star
                                        className={`w-4 h-4 ${
                                          (ratingMap[b.id] || 5) >= starVal
                                            ? 'fill-amber-500 text-amber-500'
                                            : 'text-slate-300'
                                        }`}
                                      />
                                    </button>
                                  ))}
                                </div>
                                <input
                                  type="text"
                                  placeholder={t('feedbackMessage')}
                                  value={ratingCommentMap[b.id] || ''}
                                  onChange={(e) => setRatingCommentMap((p) => ({ ...p, [b.id]: e.target.value }))}
                                  className="flex-1 min-w-[140px] px-2.5 py-1 border border-[#DDE3DC] rounded-lg bg-white text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => submitPickupRating(b.id)}
                                  className="px-3 py-1 bg-[#14532D] text-white font-semibold rounded-lg cursor-pointer"
                                >
                                  {t('submitRatingBtn')}
                                </button>
                              </div>
                            ) : null}
                          </div>
                        )}

                        {b.user_id === user.id && b.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => updateStatus(b.id, 'Cancelled')}
                            className="text-xs text-red-700 hover:underline cursor-pointer"
                          >
                            {t('cancelBtn')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
};
