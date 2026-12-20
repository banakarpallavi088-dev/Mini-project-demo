import React, { useEffect, useState } from 'react';
import { ShieldAlert, CheckCircle2, ClipboardList, Truck, Flame, Download, PackageCheck, Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, downloadCsv, formatIndianDate } from '../utils/api';
import { LocationSelector } from './LocationSelector';
import { PICKUP_UNITS } from '../i18n/translations';
import { getDistrictNamesForState } from '../data/locations';
import type { BiomedicalRecord, HealthcareFacility } from '../types';

interface OverviewResponse {
  rulesStandard: string;
  publicSafetyNotice: string;
  categories: Array<{
    color: 'Yellow' | 'Red' | 'White' | 'Blue';
    title: string;
    description: string;
    treatment: string;
  }>;
}

const COLOR_STYLES: Record<string, string> = {
  Yellow: 'bg-yellow-50 border-yellow-300 text-yellow-950',
  Red: 'bg-red-50 border-red-300 text-red-950',
  White: 'bg-slate-50 border-slate-300 text-slate-900',
  Blue: 'bg-blue-50 border-blue-300 text-blue-950',
};

const BIO_STEPS = [
  'Pending',
  'Accepted',
  'Vehicle Assigned',
  'On the Way',
  'Collected',
  'Received at Treatment Facility',
  'Treatment Recorded',
  'Completed',
];

function getBioStepIdx(status: string): number {
  if (status === 'Recorded' || status === 'Pickup Requested') return 0;
  if (status === 'Received') return 5;
  if (status === 'Treated') return 7;
  const i = BIO_STEPS.indexOf(status);
  return i >= 0 ? i : 0;
}

export const BiomedicalPage: React.FC = () => {
  const { user, language, setAuthModalOpen, showToast, t, tv, translateTexts } = useApp();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [translatedOverview, setTranslatedOverview] = useState<Record<string, string>>({});
  const [records, setRecords] = useState<BiomedicalRecord[]>([]);
  const [facilities, setFacilities] = useState<HealthcareFacility[]>([]);

  // Facility registration form
  const [facilityName, setFacilityName] = useState('');
  const [facilityType, setFacilityType] = useState('Hospital');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [fOfficer, setFOfficer] = useState(user?.name || '');
  const [fPhone, setFPhone] = useState(user?.phone || '');
  const [fEmail, setFEmail] = useState(user?.email || '');
  const [fState, setFState] = useState(user?.state || 'Karnataka');
  const [fDistrict, setFDistrict] = useState(user?.district || 'Bengaluru Urban');
  const [fTaluk, setFTaluk] = useState(user?.taluk || '');
  const [fPincode, setFPincode] = useState(user?.pincode || '');
  const [fAddress, setFAddress] = useState(user?.address || '');
  const [fAuthDetails, setFAuthDetails] = useState('');
  const [showFacilityForm, setShowFacilityForm] = useState(false);

  // Booking form
  const [selectedFacilityId, setSelectedFacilityId] = useState('');
  const [colorCategory, setColorCategory] = useState<'Yellow' | 'Red' | 'White' | 'Blue'>('Yellow');
  const [wasteDescription, setWasteDescription] = useState('');
  const [quantityKg, setQuantityKg] = useState('5');
  const [unit, setUnit] = useState('Kilograms');
  const [department, setDepartment] = useState('General Ward');
  const [containerId, setContainerId] = useState(`YLW-${Date.now().toString().slice(-4)}`);
  const [generationDate, setGenerationDate] = useState(new Date().toISOString().slice(0, 10));
  const [collectionDate, setCollectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [pickupLocation, setPickupLocation] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [responsibleOfficer, setResponsibleOfficer] = useState(user?.name || '');

  // Filters & Collector/Treatment inputs
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [assignedOnly, setAssignedOnly] = useState(false);
  const [vehicleMap, setVehicleMap] = useState<Record<string, string>>({});
  const [qtyCollectedMap, setQtyCollectedMap] = useState<Record<string, string>>({});
  const [treatMethodMap, setTreatMethodMap] = useState<Record<string, string>>({});
  const [treatTempMap, setTreatTempMap] = useState<Record<string, string>>({});
  const [treatNotesMap, setTreatNotesMap] = useState<Record<string, string>>({});

  const isAuthorisedRole =
    user && ['healthcare_facility', 'biomedical_collector', 'treatment_facility', 'admin'].includes(user.role);

  useEffect(() => {
    apiFetch<OverviewResponse>('/api/biomedical/overview').then(setOverview).catch(() => {});
  }, []);

  useEffect(() => {
    if (!overview || language === 'en') {
      setTranslatedOverview({});
      return;
    }
    const strings: string[] = [];
    for (const c of overview.categories) {
      strings.push(c.description, c.treatment);
    }
    translateTexts(strings, 'biomedical').then(setTranslatedOverview);
  }, [overview, language, translateTexts]);

  const loadFacilities = async () => {
    if (!isAuthorisedRole) return;
    try {
      const res = await apiFetch<{ facilities: HealthcareFacility[] }>('/api/biomedical/facilities');
      setFacilities(res.facilities);
      if (res.facilities.length > 0) {
        const mine = res.facilities.find((f) => f.user_id === user?.id) || res.facilities[0];
        setSelectedFacilityId((prev) => prev || mine.id);
        if (user?.role === 'healthcare_facility' && mine) {
          setFacilityName(mine.facility_name);
          setFacilityType(mine.facility_type || 'Hospital');
          setRegistrationNumber(mine.registration_number);
          setFOfficer(mine.responsible_officer);
          setFPhone(mine.contact_phone);
          setFEmail(mine.email || '');
          setFState(mine.state || 'Karnataka');
          setFDistrict(mine.district || 'Bengaluru Urban');
          setFTaluk(mine.taluk || '');
          setFPincode(mine.pincode || '');
          setFAddress(mine.address || '');
          setFAuthDetails(mine.authorization_details || '');
          setPickupLocation((prev) => prev || mine.address || '');
        }
      }
    } catch {
      // ignore
    }
  };

  const loadRecords = async () => {
    if (!isAuthorisedRole) return;
    try {
      const params = new URLSearchParams();
      if (districtFilter) params.set('district', districtFilter);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (assignedOnly) params.set('assignedOnly', 'true');
      const res = await apiFetch<{ records: BiomedicalRecord[] }>(`/api/biomedical/records?${params.toString()}`);
      setRecords(res.records);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadFacilities();
  }, [user]);

  useEffect(() => {
    loadRecords();
  }, [user, districtFilter, statusFilter, assignedOnly]);

  const handleSaveFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/biomedical/facilities', {
        method: 'POST',
        body: JSON.stringify({
          facilityName,
          facilityType,
          registrationNumber,
          responsibleOfficer: fOfficer,
          contactPhone: fPhone,
          email: fEmail,
          state: fState,
          district: fDistrict,
          taluk: fTaluk,
          pincode: fPincode,
          address: fAddress,
          authorizationDetails: fAuthDetails,
        }),
      });
      showToast('success', `${t('actionSuccess')} (${t('bioPendingVerifyNote')})`);
      setShowFacilityForm(false);
      loadFacilities();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleLogWaste = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/biomedical/records', {
        method: 'POST',
        body: JSON.stringify({
          facilityId: selectedFacilityId || undefined,
          colorCategory,
          wasteDescription: wasteDescription || `${colorCategory} waste`,
          quantityKg: Number(quantityKg),
          unit,
          generationDate,
          collectionDate,
          pickupLocation,
          specialInstructions,
          department,
          containerId,
          responsibleOfficer: responsibleOfficer || user?.name,
          requestCollection: true,
        }),
      });
      showToast('success', `${t('actionSuccess')} (${containerId})`);
      setWasteDescription('');
      setSpecialInstructions('');
      setContainerId(`${colorCategory.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`);
      loadRecords();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const updateBioStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/biomedical/records/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, vehicleNumber: vehicleMap[id] || '' }),
      });
      showToast('success', `${id} → ${tv(status)}`);
      loadRecords();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleCollect = async (r: BiomedicalRecord) => {
    try {
      const res = await apiFetch<{ acknowledgementNo: string }>(`/api/biomedical/records/${r.id}/collect`, {
        method: 'POST',
        body: JSON.stringify({
          collectedQuantityKg: Number(qtyCollectedMap[r.id] || r.quantity_kg),
          containerIds: r.container_id,
          transferVehicle: vehicleMap[r.id] || r.vehicle_number || 'KA-04-BM-9002',
          transferDetails: 'Barcoded manifest sealed under BMWM 2016',
        }),
      });
      showToast('success', `${t('bioAckNo')}: ${res.acknowledgementNo}`);
      loadRecords();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleReceive = async (id: string) => {
    try {
      await apiFetch(`/api/biomedical/records/${id}/receive`, { method: 'POST', body: JSON.stringify({}) });
      showToast('success', tv('Received at Treatment Facility'));
      loadRecords();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleTreat = async (id: string, markCompleted: boolean) => {
    try {
      await apiFetch(`/api/biomedical/records/${id}/treat`, {
        method: 'POST',
        body: JSON.stringify({
          treatmentMethod: treatMethodMap[id] || 'Autoclaving + Shredding (BMWM 2016)',
          autoclavingTempC: Number(treatTempMap[id] || 134),
          completionNotes: treatNotesMap[id] || 'Cycle documented under BMWM 2016',
          markCompleted,
        }),
      });
      showToast('success', markCompleted ? tv('Completed') : tv('Treatment Recorded'));
      loadRecords();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleDownloadCsv = async () => {
    try {
      await downloadCsv('/api/biomedical/report.csv', 'waste-to-worth-bmwm-2016-report.csv');
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const myFacility = facilities.find((f) => f.user_id === user?.id) || facilities[0];
  const isVerifiedAuth =
    myFacility &&
    (String(myFacility.authorization_status || '').includes('Verified') ||
      String(myFacility.authorization_status || '').includes('Demo'));
  const karnatakaDistricts = getDistrictNamesForState('Karnataka');

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Critical Citizen Safety Notice */}
      <div className="bg-red-50 border border-red-300 rounded-2xl p-6 space-y-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-red-950">{t('bioWarningTitle')}</h1>
            <p className="text-sm font-medium text-red-900">{t('bioRulesStandard')}</p>
            <p className="text-sm text-red-900 leading-relaxed pt-1">{t('bioSafetyBanner')}</p>
          </div>
        </div>
      </div>

      {/* Four Colour-Coded Categories (Public Educational Reference) */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t('bioSegregationTitle')}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden">
            <img
              src="/src/assets/images/biomedical_safety_1796115338866.jpg"
              alt={t('bioSegregationTitle')}
              referrerPolicy="no-referrer"
              className="w-full h-full min-h-[260px] object-cover"
            />
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(overview?.categories || []).map((cat) => (
              <div key={cat.color} className={`p-5 rounded-2xl border space-y-2 ${COLOR_STYLES[cat.color]}`}>
                <div className="text-sm font-bold">{tv(cat.color)}</div>
                <p className="text-xs leading-relaxed">
                  {translatedOverview[cat.description] || cat.description}
                </p>
                <div className="text-[11px] font-medium pt-1 border-t border-black/10">
                  {translatedOverview[cat.treatment] || cat.treatment}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role-Restricted Professional Portal */}
      <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DDE3DC]">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t('bioRestrictedTitle')}</h2>
            <p className="text-xs text-slate-600 mt-0.5">{t('bioRulesStandard')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isAuthorisedRole && (
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-[#14532D] hover:bg-[#EEF2ED] cursor-pointer"
              >
                <Download className="w-4 h-4" /> {t('bioDownloadCsvBtn')}
              </button>
            )}
            {user && (
              <span className="text-xs font-semibold text-[#14532D]">
                {tv(user.role)} ({tv(user.authorization_status)})
              </span>
            )}
          </div>
        </div>

        {!isAuthorisedRole ? (
          <div className="py-10 text-center space-y-3">
            <ClipboardList className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">{t('bioRestrictedTitle')}</p>
            <p className="text-xs text-slate-500 max-w-xl mx-auto leading-relaxed">{t('bioRestrictedBody')}</p>
            <p className="text-xs text-slate-600">{t('bioRestrictedSignInCta')}</p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('signIn')}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Healthcare Facility Registration & Verification Banner */}
            {(user.role === 'healthcare_facility' || user.role === 'admin') && (
              <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-[#14532D]" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {myFacility ? myFacility.facility_name : t('bioFacilityRegTitle')}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {myFacility
                          ? `${tv(myFacility.authorization_status)} · ${myFacility.district}, ${myFacility.state}${myFacility.pincode ? ` (${myFacility.pincode})` : ''}`
                          : t('bioPendingVerifyNote')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFacilityForm((v) => !v)}
                    className="px-3 py-1.5 border border-[#DDE3DC] bg-white rounded-lg text-xs font-semibold text-[#14532D] cursor-pointer"
                  >
                    {t('bioFacilityRegTitle')}
                  </button>
                </div>

                {!isVerifiedAuth && (
                  <p className="text-xs text-amber-800 font-medium">{t('bioUnverifiedWarning')}</p>
                )}

                {showFacilityForm && (
                  <form onSubmit={handleSaveFacility} className="pt-3 border-t border-[#DDE3DC] space-y-3">
                    <p className="text-xs text-slate-500">{t('bioPendingVerifyNote')}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioFacilityName')} *</label>
                        <input type="text" required value={facilityName} onChange={(e) => setFacilityName(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioFacilityType')} *</label>
                        <select value={facilityType} onChange={(e) => setFacilityType(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                          <option value="Hospital">{tv('Hospital')}</option>
                          <option value="Clinic">{tv('Clinic')}</option>
                          <option value="Medical Laboratory">{tv('Medical Laboratory')}</option>
                          <option value="Dental Clinic">{tv('Dental Clinic')}</option>
                          <option value="Diagnostic Centre">{tv('Diagnostic Centre')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioRegNumber')} *</label>
                        <input type="text" required value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white font-mono" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioResponsibleOfficer')} *</label>
                        <input type="text" required value={fOfficer} onChange={(e) => setFOfficer(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('mobileNumberLabel')} *</label>
                        <input type="tel" required value={fPhone} onChange={(e) => setFPhone(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('emailAddress')}</label>
                        <input type="email" value={fEmail} onChange={(e) => setFEmail(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                      </div>
                    </div>

                    <LocationSelector
                      value={{
                        country: 'India',
                        state: fState,
                        district: fDistrict,
                        taluk: fTaluk,
                        village: '',
                        pincode: fPincode,
                      }}
                      onChange={(loc) => {
                        setFState(loc.state);
                        setFDistrict(loc.district);
                        setFTaluk(loc.taluk);
                        setFPincode(loc.pincode);
                      }}
                      showCountry
                      showTaluk
                      showVillage={false}
                      showPincode
                      required
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('locationLabel')} *</label>
                        <input type="text" required value={fAddress} onChange={(e) => setFAddress(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioAuthDetails')}</label>
                        <input type="text" value={fAuthDetails} onChange={(e) => setFAuthDetails(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                      </div>
                    </div>
                    <button type="submit" className="px-4 py-2 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer">
                      {t('bioSaveFacilityBtn')}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Biomedical Collection Booking Form */}
            {(user.role === 'healthcare_facility' || user.role === 'admin') && (
              <form onSubmit={handleLogWaste} className="p-5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-4">
                <h3 className="text-base font-bold text-slate-900">{t('bioBookingFormTitle')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {facilities.length > 0 && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioFacilityName')}</label>
                      <select
                        value={selectedFacilityId}
                        onChange={(e) => setSelectedFacilityId(e.target.value)}
                        className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                      >
                        {facilities.map((f) => (
                          <option key={f.id} value={f.id}>{f.facility_name} ({f.district})</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioColorCategory')} *</label>
                    <select
                      value={colorCategory}
                      onChange={(e) => {
                        const c = e.target.value as 'Yellow' | 'Red' | 'White' | 'Blue';
                        setColorCategory(c);
                        setContainerId(`${c.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`);
                      }}
                      className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                    >
                      <option value="Yellow">{tv('Yellow')}</option>
                      <option value="Red">{tv('Red')}</option>
                      <option value="White">{tv('White')}</option>
                      <option value="Blue">{tv('Blue')}</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t('quantityLabel')} *</label>
                      <input type="number" step="0.1" min="0.1" required value={quantityKg} onChange={(e) => setQuantityKg(e.target.value)} className="w-full px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white tabular-nums" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t('measurementUnitLabel')}</label>
                      <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-2 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                        {PICKUP_UNITS.map((u) => (
                          <option key={u} value={u}>{tv(u)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioContainerId')} *</label>
                    <input type="text" required value={containerId} onChange={(e) => setContainerId(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white font-mono" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioDepartment')} *</label>
                    <input type="text" required value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioGenerationDate')} *</label>
                    <input type="date" required value={generationDate} onChange={(e) => setGenerationDate(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioCollectionDate')} *</label>
                    <input type="date" required value={collectionDate} onChange={(e) => setCollectionDate(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioResponsibleOfficer')} *</label>
                    <input type="text" required value={responsibleOfficer} onChange={(e) => setResponsibleOfficer(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioPickupLocation')}</label>
                    <input type="text" value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('descriptionLabel')}</label>
                    <input type="text" value={wasteDescription} onChange={(e) => setWasteDescription(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioSpecialInstructions')}</label>
                    <input type="text" value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white" />
                  </div>
                </div>

                <button type="submit" className="px-5 py-2.5 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
                  {t('bioRecordAndRequestBtn')}
                </button>
              </form>
            )}

            {/* Filters for Records */}
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
              <select value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="px-3 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white">
                <option value="">{t('allDistricts')}</option>
                {karnatakaDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white">
                <option value="All">{t('allCategories')}</option>
                {BIO_STEPS.map((st) => <option key={st} value={st}>{tv(st)}</option>)}
              </select>
              {user.role === 'biomedical_collector' && (
                <button
                  type="button"
                  onClick={() => setAssignedOnly((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    assignedOnly ? 'bg-[#14532D] text-white border-[#14532D]' : 'bg-white text-[#14532D] border-[#DDE3DC]'
                  }`}
                >
                  {assignedOnly ? t('showAssignedOnly') : t('showAllDistricts')}
                </button>
              )}
            </div>

            {/* Chain of Custody Cards / List */}
            {records.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">{t('emptyListTitle')}</p>
            ) : (
              <div className="space-y-4">
                {records.map((r) => {
                  const idx = getBioStepIdx(r.status);
                  const isFacilityVerified =
                    String(r.authorization_status || '').includes('Verified') ||
                    String(r.authorization_status || '').includes('Demo');
                  return (
                    <div key={r.id} className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-bold text-slate-900">
                          <span className="font-mono text-xs text-[#14532D] mr-2 tabular-nums">{r.container_id}</span>
                          {tv(r.color_category)} · <span className="tabular-nums">{r.quantity_kg} {tv(r.unit || 'Kilograms')}</span>
                        </div>
                        <span className="text-xs font-semibold text-[#14532D]">
                          {tv(r.status)}{r.is_demo ? ` · ${t('demoLabel')}` : ''}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-0.5">
                        <div className="font-medium text-slate-900">
                          {r.facility_name} ({r.district || 'Karnataka'}{r.taluk ? `, ${r.taluk}` : ''}) ·{' '}
                          <span className={isFacilityVerified ? 'text-[#15803D]' : 'text-amber-700'}>
                            {isFacilityVerified ? tv(r.authorization_status) : t('bioUnverifiedWarning')}
                          </span>
                        </div>
                        <div>
                          {r.department} · {r.waste_description}
                          {r.pickup_location ? ` · ${r.pickup_location}` : ''}
                        </div>
                        <div className="tabular-nums">
                          {t('bioGenerationDate')}: {formatIndianDate(r.generation_date)}
                          {r.collection_date ? ` · ${t('bioCollectionDate')}: ${formatIndianDate(r.collection_date)}` : ''}
                          {r.acknowledgement_no ? ` · ${t('bioAckNo')}: ${r.acknowledgement_no}` : ''}
                        </div>
                        {r.treatment_method && (
                          <div className="text-blue-900 font-medium">
                            {r.treatment_method} {r.autoclaving_temp_c ? `(${r.autoclaving_temp_c}°C)` : ''}
                          </div>
                        )}
                      </div>

                      {/* 8-Step BMWM Custody Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1">
                        {BIO_STEPS.map((st, sIdx) => (
                          <div
                            key={st}
                            className={`text-[10px] py-1 px-1 rounded text-center font-medium truncate ${
                              sIdx <= idx ? 'bg-[#14532D] text-white' : 'bg-white border border-[#DDE3DC] text-slate-400'
                            }`}
                            title={tv(st)}
                          >
                            {tv(st)}
                          </div>
                        ))}
                      </div>

                      {/* Collector & Treatment Facility Action Controls */}
                      <div className="pt-2 border-t border-[#DDE3DC] flex flex-wrap items-center gap-2">
                        {(user.role === 'biomedical_collector' || user.role === 'admin') && (
                          <>
                            {(r.status === 'Pending' || r.status === 'Recorded' || r.status === 'Pickup Requested') && (
                              <button type="button" onClick={() => updateBioStatus(r.id, 'Accepted')} className="px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer">
                                {tv('Accepted')}
                              </button>
                            )}
                            {(r.status === 'Accepted' || r.status === 'Pending' || r.status === 'Pickup Requested') && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  placeholder={t('bioVehicleAssign')}
                                  value={vehicleMap[r.id] || ''}
                                  onChange={(e) => setVehicleMap((p) => ({ ...p, [r.id]: e.target.value }))}
                                  className="px-2.5 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                                />
                                <button type="button" onClick={() => updateBioStatus(r.id, 'Vehicle Assigned')} className="px-3 py-1.5 bg-[#EEF2ED] text-[#14532D] text-xs font-semibold rounded-lg cursor-pointer">
                                  {tv('Vehicle Assigned')}
                                </button>
                              </div>
                            )}
                            {r.status === 'Vehicle Assigned' && (
                              <button type="button" onClick={() => updateBioStatus(r.id, 'On the Way')} className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg cursor-pointer">
                                {tv('On the Way')}
                              </button>
                            )}
                            {['Pending', 'Recorded', 'Pickup Requested', 'Accepted', 'Vehicle Assigned', 'On the Way'].includes(r.status) && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  step="0.1"
                                  placeholder={t('bioCollectedQty')}
                                  value={qtyCollectedMap[r.id] || ''}
                                  onChange={(e) => setQtyCollectedMap((p) => ({ ...p, [r.id]: e.target.value }))}
                                  className="w-28 px-2 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white tabular-nums"
                                />
                                <button type="button" onClick={() => handleCollect(r)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#15803D] text-white text-xs font-semibold rounded-lg cursor-pointer">
                                  <Truck className="w-3.5 h-3.5" /> {tv('Collected')}
                                </button>
                              </div>
                            )}
                          </>
                        )}

                        {(user.role === 'treatment_facility' || user.role === 'admin') && r.status === 'Collected' && (
                          <button type="button" onClick={() => handleReceive(r.id)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EEF2ED] text-[#14532D] text-xs font-semibold rounded-lg cursor-pointer">
                            <PackageCheck className="w-3.5 h-3.5" /> {t('bioConfirmReceiptBtn')}
                          </button>
                        )}

                        {(user.role === 'treatment_facility' || user.role === 'admin') &&
                          ['Collected', 'Received', 'Received at Treatment Facility'].includes(r.status) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                placeholder={t('bioTreatmentMethod')}
                                value={treatMethodMap[r.id] || ''}
                                onChange={(e) => setTreatMethodMap((p) => ({ ...p, [r.id]: e.target.value }))}
                                className="px-2 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                              />
                              <input
                                type="number"
                                placeholder={t('bioTempC')}
                                value={treatTempMap[r.id] || ''}
                                onChange={(e) => setTreatTempMap((p) => ({ ...p, [r.id]: e.target.value }))}
                                className="w-20 px-2 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white tabular-nums"
                              />
                              <input
                                type="text"
                                placeholder={t('bioCompletionNotes')}
                                value={treatNotesMap[r.id] || ''}
                                onChange={(e) => setTreatNotesMap((p) => ({ ...p, [r.id]: e.target.value }))}
                                className="px-2 py-1 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                              />
                              <button type="button" onClick={() => handleTreat(r.id, false)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer">
                                <Flame className="w-3.5 h-3.5" /> {t('bioRecordTreatmentBtn')}
                              </button>
                              <button type="button" onClick={() => handleTreat(r.id, true)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer">
                                <CheckCircle2 className="w-3.5 h-3.5" /> {t('bioMarkCompletedBtn')}
                              </button>
                            </div>
                          )}

                        {r.status === 'Treatment Recorded' &&
                          (user.role === 'treatment_facility' || user.role === 'admin') && (
                            <button type="button" onClick={() => updateBioStatus(r.id, 'Completed')} className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#14532D] text-white text-xs font-semibold rounded-lg cursor-pointer">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {t('bioMarkCompletedBtn')}
                            </button>
                          )}

                        {(r.status === 'Completed' || r.status === 'Treated') && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                            <CheckCircle2 className="w-4 h-4" /> {tv(r.status)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
};
