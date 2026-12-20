import React, { useState } from 'react';
import { X, KeyRound, UserPlus, LogIn, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../utils/api';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import { LocationSelector } from './LocationSelector';
import type { LanguageCode, UserProfile, UserRole } from '../types';

const ROLE_VALUES: UserRole[] = [
  'citizen',
  'farmer',
  'buyer',
  'waste_collector',
  'agricultural_collector',
  'recycling_business',
  'ngo',
  'healthcare_facility',
  'biomedical_collector',
  'treatment_facility',
];

const DEMO_ACCOUNTS: Array<{ email: string; role: string }> = [
  { email: 'farmer.demo@wastetoworth.in', role: 'Farmer' },
  { email: 'buyer.demo@wastetoworth.in', role: 'Buyer' },
  { email: 'citizen.demo@wastetoworth.in', role: 'Citizen' },
  { email: 'collector.demo@wastetoworth.in', role: 'Agri Collector' },
  { email: 'waste.collector@wastetoworth.in', role: 'Waste Collector' },
  { email: 'hospital.demo@wastetoworth.in', role: 'Hospital' },
  { email: 'biocollector.demo@wastetoworth.in', role: 'Bio Collector' },
  { email: 'treatment.demo@wastetoworth.in', role: 'CBMWTF' },
  { email: 'admin.demo@wastetoworth.in', role: 'Admin' },
];

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, loginSuccess, language, showToast, t, tv } = useApp();
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('citizen');
  const [state, setState] = useState('Karnataka');
  const [district, setDistrict] = useState('Bengaluru Urban');
  const [taluk, setTaluk] = useState('');
  const [village, setVillage] = useState('');
  const [pincode, setPincode] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [organizationName, setOrganizationName] = useState('');
  const [facilityType, setFacilityType] = useState('Hospital');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [authorizationDetails, setAuthorizationDetails] = useState('');
  const [regLang, setRegLang] = useState<LanguageCode>(language);
  const [regMode, setRegMode] = useState<'simple' | 'advanced'>('advanced');

  // Password reset fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [generatedCodeNotice, setGeneratedCodeNotice] = useState('');

  if (!authModalOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      loginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          name,
          phone,
          role,
          state,
          district,
          taluk,
          village,
          pincode,
          lat,
          lng,
          organizationName,
          facilityType: role === 'healthcare_facility' ? facilityType : undefined,
          registrationNumber: role === 'healthcare_facility' ? registrationNumber : undefined,
          authorizationDetails: role === 'healthcare_facility' ? authorizationDetails : undefined,
          language: regLang,
          interfaceMode: regMode,
        }),
      });
      loginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; resetCode?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      setGeneratedCodeNotice(res.resetCode ? `${t('resetCodeLabel')}: ${res.resetCode}` : res.message);
      if (res.resetCode) setResetCode(res.resetCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetCode, newPassword }),
      });
      showToast('success', t('actionSuccess'));
      setTab('login');
      setEmail(resetEmail);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#DDE3DC] rounded-2xl max-w-2xl w-full p-6 my-8 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-[#DDE3DC]">
          <h2 className="text-xl font-bold text-[#14532D]">{t('myAccount')} · {t('brandName')}</h2>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-1 p-1 bg-[#F7F6F2] border border-[#DDE3DC] rounded-lg my-4">
          <button
            type="button"
            onClick={() => { setTab('login'); setError(''); }}
            className={`flex-1 py-2 text-sm font-medium rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'login' ? 'bg-white text-[#14532D] shadow-sm' : 'text-slate-600'
            }`}
          >
            <LogIn className="w-4 h-4" /> {t('authSignInTab')}
          </button>
          <button
            type="button"
            onClick={() => { setTab('register'); setError(''); }}
            className={`flex-1 py-2 text-sm font-medium rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'register' ? 'bg-white text-[#14532D] shadow-sm' : 'text-slate-600'
            }`}
          >
            <UserPlus className="w-4 h-4" /> {t('authRegisterTab')}
          </button>
          <button
            type="button"
            onClick={() => { setTab('reset'); setError(''); }}
            className={`flex-1 py-2 text-sm font-medium rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'reset' ? 'bg-white text-[#14532D] shadow-sm' : 'text-slate-600'
            }`}
          >
            <KeyRound className="w-4 h-4" /> {t('authForgotTab')}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        {tab === 'login' && (
          <div className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('emailAddress')}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#DDE3DC] rounded-lg text-sm focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('passwordLabel')}</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#DDE3DC] rounded-lg text-sm focus:outline-none focus:border-[#15803D]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#14532D] hover:bg-[#166534] text-white font-semibold rounded-lg text-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? t('loadingLabel') : t('authSignInTab')}
              </button>
            </form>

            <div className="pt-4 border-t border-[#DDE3DC]">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-2">
                <Info className="w-4 h-4 text-[#15803D]" />
                <span>{t('quickDemoAccounts')} · {t('demoLoginHint')}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('Demo@2026');
                    }}
                    className="text-left px-2.5 py-2 rounded-lg bg-[#F7F6F2] hover:bg-[#EEF2ED] border border-[#DDE3DC] text-xs cursor-pointer"
                  >
                    <div className="font-semibold text-[#14532D]">{tv(acc.role)}</div>
                    <div className="text-[11px] text-slate-500 truncate">{acc.email}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5 max-h-[68vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('fullName')} *</label>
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
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('emailAddress')} *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('passwordLabel')} *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('accountRole')} *</label>
                <select
                  value={role}
                  onChange={(e) => {
                    const r = e.target.value as UserRole;
                    setRole(r);
                    if (r === 'farmer') setRegMode('simple');
                  }}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                >
                  {ROLE_VALUES.map((r) => (
                    <option key={r} value={r}>{tv(r)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('languageLabel')}</label>
                <select
                  value={regLang}
                  onChange={(e) => setRegLang(e.target.value as LanguageCode)}
                  className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.nativeName} ({l.englishName})</option>
                  ))}
                </select>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('organizationOptional')}</label>
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
              />
            </div>

            {role === 'healthcare_facility' && (
              <div className="p-3 rounded-xl bg-red-50/60 border border-red-200 space-y-2.5">
                <p className="text-xs font-semibold text-red-900">{t('bioFacilityRegTitle')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioFacilityType')}</label>
                    <select value={facilityType} onChange={(e) => setFacilityType(e.target.value)} className="w-full px-2 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white">
                      <option value="Hospital">{tv('Hospital')}</option>
                      <option value="Clinic">{tv('Clinic')}</option>
                      <option value="Medical Laboratory">{tv('Medical Laboratory')}</option>
                      <option value="Dental Clinic">{tv('Dental Clinic')}</option>
                      <option value="Diagnostic Centre">{tv('Diagnostic Centre')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioRegNumber')}</label>
                    <input type="text" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className="w-full px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('bioAuthDetails')}</label>
                    <input type="text" value={authorizationDetails} onChange={(e) => setAuthorizationDetails(e.target.value)} className="w-full px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white" />
                  </div>
                </div>
                <p className="text-[11px] text-slate-600">{t('bioPendingVerifyNote')}</p>
              </div>
            )}

            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input type="radio" name="regMode" checked={regMode === 'simple'} onChange={() => setRegMode('simple')} />
                {t('simpleMode')}
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input type="radio" name="regMode" checked={regMode === 'advanced'} onChange={() => setRegMode('advanced')} />
                {t('advancedMode')}
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#14532D] hover:bg-[#166534] text-white font-semibold rounded-lg text-sm cursor-pointer disabled:opacity-60"
            >
              {loading ? t('loadingLabel') : t('authRegisterTab')}
            </button>
          </form>
        )}

        {tab === 'reset' && (
          <div className="space-y-4">
            <form onSubmit={handleRequestReset} className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">{t('forgotPasswordPrompt')}</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder={t('emailAddress')}
                  className="flex-1 px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-[#14532D] text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  {t('sendResetCode')}
                </button>
              </div>
            </form>
            {generatedCodeNotice && (
              <div className="p-3 rounded-lg bg-[#EEF2ED] border border-[#DDE3DC] text-xs font-mono text-[#14532D]">
                {generatedCodeNotice}
              </div>
            )}
            <form onSubmit={handleCompleteReset} className="space-y-3 pt-2 border-t border-[#DDE3DC]">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('resetCodeLabel')}</label>
                <input type="text" required value={resetCode} onChange={(e) => setResetCode(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('newPasswordLabel')}</label>
                <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
              </div>
              <button type="submit" disabled={loading} className="w-full py-2.5 bg-[#14532D] text-white rounded-lg text-sm font-semibold cursor-pointer">
                {t('confirmResetBtn')}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
