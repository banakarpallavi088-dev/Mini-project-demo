import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  Leaf,
  MapPin,
  Recycle,
  ShieldAlert,
  Sprout,
  Truck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../utils/api';
import { SimpleModeHome } from './SimpleModeHome';

interface PublicStats {
  verified: {
    registeredUsers: number;
    wasteCollectedKg: number;
    itemsReused: number;
    farmersConnected: number;
    completedActivities: number;
  };
  demo: {
    registeredUsers: number;
    wasteCollectedKg: number;
    itemsReused: number;
    farmersConnected: number;
    completedActivities: number;
  };
}

export const HomePage: React.FC = () => {
  const { mode, user, setRoute, setAuthModalOpen, t } = useApp();
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    apiFetch<PublicStats>('/api/stats/public').then(setStats).catch(() => {});
  }, []);

  if (mode === 'simple') {
    return <SimpleModeHome />;
  }

  return (
    <main className="space-y-16 pb-16">
      {/* HERO SECTION */}
      <section className="bg-white border-b border-[#DDE3DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs sm:text-sm font-medium text-[#15803D]">
                {t('tagline')}
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 text-balance leading-[1.12]">
                {t('heroTitle')}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                {t('heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => (user ? setRoute('dashboard') : setAuthModalOpen(true))}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t('ctaStartJourney')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('ai-identify')}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#EEF2ED] hover:bg-[#DDE3DC] text-[#14532D] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t('ctaIdentifyWaste')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('agri-marketplace')}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#DDE3DC] hover:border-[#15803D] text-slate-800 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t('ctaExploreMarket')}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-[#DDE3DC] bg-[#EEF2ED] relative">
                <img
                  src="/src/assets/images/hero_circular_india_1796115337066.jpg"
                  alt={t('brandName')}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5 text-white">
                  <p className="text-xs text-emerald-200">{t('tagline')}</p>
                  <p className="text-sm sm:text-base font-semibold mt-0.5">{t('footerMission')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Live Platform Impact Strip */}
          <div className="mt-10 pt-8 border-t border-[#DDE3DC]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-slate-800">{t('impactSnapshotTitle')}</h2>
              <span className="text-xs text-slate-500">
                {t('verifiedCommunityImpact')} / {t('demoDatasetSummary')}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: t('registeredUsers'), verified: stats?.verified.registeredUsers ?? 0, demo: stats?.demo.registeredUsers ?? 9, unit: '' },
                { label: t('wasteCollectedKg'), verified: stats?.verified.wasteCollectedKg ?? 0, demo: stats?.demo.wasteCollectedKg ?? 465, unit: ' kg' },
                { label: t('itemsReused'), verified: stats?.verified.itemsReused ?? 0, demo: stats?.demo.itemsReused ?? 15, unit: '' },
                { label: t('farmersConnected'), verified: stats?.verified.farmersConnected ?? 0, demo: stats?.demo.farmersConnected ?? 1, unit: '' },
                { label: t('completedActivities'), verified: stats?.verified.completedActivities ?? 0, demo: stats?.demo.completedActivities ?? 4, unit: '' },
              ].map((stat) => (
                <div key={stat.label} className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="text-xs text-slate-600">{stat.label}</div>
                  <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">
                    {stat.verified}{stat.unit}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums mt-1">
                    + {stat.demo}{stat.unit} ({t('demoLabel')})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-semibold text-[#15803D]">{t('brandName')}</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {t('howItWorksTitle')}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t('footerMission')}</p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { title: t('step1Title'), desc: t('step1Desc') },
              { title: t('step2Title'), desc: t('step2Desc') },
              { title: t('step3Title'), desc: t('step3Desc') },
            ].map((step) => (
              <div key={step.title} className="p-5 rounded-xl bg-white border border-[#DDE3DC] space-y-2">
                <div className="text-sm font-semibold text-[#15803D]">{step.title}</div>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* THREE DEDICATED STREAMS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('footerModules')}</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{t('threePillarsTitle')}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Agricultural Waste Solutions */}
          <div className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col">
            <div className="h-48 bg-[#EEF2ED]">
              <img
                src="/src/assets/images/agri_waste_coir_1796115336697.jpg"
                alt={t('pillarAgriTitle')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{t('pillarAgriTitle')}</h3>
                <p className="text-sm text-slate-600 mt-2">{t('pillarAgriDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('agri-marketplace')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
              >
                <Sprout className="w-4 h-4" /> {t('navAgriMarket')}
              </button>
            </div>
          </div>

          {/* Household Recycling & Reuse */}
          <div className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col">
            <div className="h-48 bg-[#EEF2ED]">
              <img
                src="/src/assets/images/waste_sorting_clean_1796115338077.jpg"
                alt={t('pillarHouseholdTitle')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{t('pillarHouseholdTitle')}</h3>
                <p className="text-sm text-slate-600 mt-2">{t('pillarHouseholdDesc')}</p>
              </div>
              <div className="flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => setRoute('marketplace')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  <Recycle className="w-4 h-4" /> {t('navHouseholdMarket')}
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('centres')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  <MapPin className="w-4 h-4" /> {t('navCentres')}
                </button>
              </div>
            </div>
          </div>

          {/* Biomedical Waste Management */}
          <div className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col">
            <div className="h-48 bg-[#EEF2ED]">
              <img
                src="/src/assets/images/biomedical_safety_1796115338866.jpg"
                alt={t('pillarBioTitle')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{t('pillarBioTitle')}</h3>
                <p className="text-sm text-slate-600 mt-2">{t('pillarBioDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('biomedical')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" /> {t('navBiomedical')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* REUSE IDEAS + COMMUNITY CHALLENGES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DDE3DC] rounded-2xl p-6 flex flex-col sm:flex-row gap-5 items-center">
          <img
            src="/src/assets/images/reuse_upcycling_1796115337814.jpg"
            alt={t('reuseTitle')}
            referrerPolicy="no-referrer"
            className="w-full sm:w-44 h-44 rounded-xl object-cover shrink-0 border border-[#DDE3DC]"
          />
          <div className="space-y-2.5">
            <h3 className="text-xl font-bold text-slate-900">{t('reuseTitle')}</h3>
            <p className="text-sm text-slate-600">{t('reuseSubtitle')}</p>
            <button
              type="button"
              onClick={() => setRoute('reuse')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
            >
              <Compass className="w-4 h-4" /> {t('navReuse')}
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#DDE3DC] rounded-2xl p-6 flex flex-col sm:flex-row gap-5 items-center">
          <img
            src="/src/assets/images/community_cleanup_1796115339412.jpg"
            alt={t('challengesTitle')}
            referrerPolicy="no-referrer"
            className="w-full sm:w-44 h-44 rounded-xl object-cover shrink-0 border border-[#DDE3DC]"
          />
          <div className="space-y-2.5">
            <h3 className="text-xl font-bold text-slate-900">{t('challengesTitle')}</h3>
            <p className="text-sm text-slate-600">{t('challengesSubtitle')}</p>
            <button
              type="button"
              onClick={() => setRoute('challenges')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
            >
              <Users className="w-4 h-4" /> {t('navChallenges')}
            </button>
          </div>
        </div>
      </section>

      {/* MISSION + PICKUP SERVICES QUICK LINK */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#14532D] text-white rounded-2xl p-7 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs text-emerald-200 font-medium">
            <Leaf className="w-4 h-4" /> {t('brandName')}
          </div>
          <h2 className="text-2xl font-bold">{t('tagline')}</h2>
          <p className="text-sm sm:text-base text-emerald-50 leading-relaxed">{t('footerMission')}</p>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold text-slate-900">{t('pickupsPageTitle')}</h3>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
            <li className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span>{t('pickupCardAgriTitle')}</span>
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            </li>
            <li className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span>{t('pickupCardHouseholdTitle')}</span>
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            </li>
            <li className="flex items-center justify-between py-1.5">
              <span>{t('pickupCardBioTitle')}</span>
              <CheckCircle2 className="w-4 h-4 text-red-700" />
            </li>
          </ul>
          <div className="pt-1 flex gap-3">
            <button
              type="button"
              onClick={() => setRoute('pickups')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
            >
              <Truck className="w-3.5 h-3.5" /> {t('navPickups')}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};
