import React from 'react';
import {
  Camera,
  MapPin,
  Sprout,
  Truck,
  Lightbulb,
  Award,
  Volume2,
  Mic,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PageRoute } from '../types';

export const SimpleModeHome: React.FC = () => {
  const { setRoute, speakText, openMitraWithQuery, setMode, t } = useApp();

  const tiles: Array<{
    title: string;
    desc: string;
    route: PageRoute;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      title: t('simpleSellWaste'),
      desc: t('simpleSellWasteDesc'),
      route: 'agri-marketplace',
      icon: <Sprout className="w-9 h-9 text-[#14532D]" />,
      accent: 'bg-[#EEF2ED] border-[#15803D]/30',
    },
    {
      title: t('simpleBookPickup'),
      desc: t('simpleBookPickupDesc'),
      route: 'pickups',
      icon: <Truck className="w-9 h-9 text-[#14532D]" />,
      accent: 'bg-[#EEF2ED] border-[#15803D]/30',
    },
    {
      title: t('simpleReuseIdeas'),
      desc: t('simpleReuseIdeasDesc'),
      route: 'reuse',
      icon: <Lightbulb className="w-9 h-9 text-amber-700" />,
      accent: 'bg-amber-50/70 border-amber-200',
    },
    {
      title: t('simpleIdentifyWaste'),
      desc: t('simpleIdentifyWasteDesc'),
      route: 'ai-identify',
      icon: <Camera className="w-9 h-9 text-[#14532D]" />,
      accent: 'bg-[#EEF2ED] border-[#15803D]/30',
    },
    {
      title: t('simpleFindBuyers'),
      desc: t('simpleFindBuyersDesc'),
      route: 'centres',
      icon: <MapPin className="w-9 h-9 text-blue-700" />,
      accent: 'bg-blue-50/70 border-blue-200',
    },
    {
      title: t('simpleMyContribution'),
      desc: t('simpleMyContributionDesc'),
      route: 'dashboard',
      icon: <Award className="w-9 h-9 text-[#14532D]" />,
      accent: 'bg-[#EEF2ED] border-[#15803D]/30',
    },
  ];

  const handleListenPage = () => {
    const summary = `${t('welcomeLangTitle')} ${tiles
      .map((item, idx) => `${idx + 1}. ${item.title}. ${item.desc}`)
      .join(' ')}`;
    speakText(summary);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="bg-white border border-[#DDE3DC] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#15803D]">
            {t('simpleGreeting')} · {t('brandName')}
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 text-balance">
            {t('heroTitle')}
          </h1>
          <p className="text-base sm:text-lg text-slate-700 max-w-2xl">
            {t('tagline')}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={handleListenPage}
            className="inline-flex items-center gap-2.5 px-5 py-3.5 bg-[#14532D] hover:bg-[#166534] text-white text-base font-semibold rounded-xl cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>{t('readAloud')}</span>
          </button>
          <button
            type="button"
            onClick={() => openMitraWithQuery('')}
            className="inline-flex items-center gap-2.5 px-5 py-3.5 bg-[#EEF2ED] hover:bg-[#DDE3DC] text-[#14532D] border border-[#15803D]/30 text-base font-semibold rounded-xl cursor-pointer"
          >
            <Mic className="w-5 h-5" />
            <span>{t('voiceSpeakBtn')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {tiles.map((tile) => (
          <button
            key={tile.title}
            type="button"
            onClick={() => setRoute(tile.route)}
            className={`text-left p-6 sm:p-7 rounded-2xl border bg-white hover:border-[#15803D] transition-colors flex flex-col justify-between min-h-[200px] cursor-pointer group ${tile.accent}`}
          >
            <div className="space-y-4">
              <div className="w-16 h-16 rounded-xl bg-white border border-[#DDE3DC] flex items-center justify-center">
                {tile.icon}
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {tile.title}
                </h2>
                <p className="text-base text-slate-700 mt-2 leading-relaxed">
                  {tile.desc}
                </p>
              </div>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-base font-semibold text-[#14532D] group-hover:translate-x-1 transition-transform">
              <ArrowRight className="w-5 h-5" />
            </div>
          </button>
        ))}
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-amber-800 shrink-0 mt-0.5" />
          <p className="text-sm sm:text-base text-amber-950 font-medium">
            {t('bioSafetyBanner')}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRoute('marketplace')}
            className="px-4 py-2.5 bg-white border border-amber-300 rounded-xl text-sm font-semibold text-slate-900 cursor-pointer"
          >
            {t('navHouseholdMarket')}
          </button>
          <button
            type="button"
            onClick={() => setMode('advanced')}
            className="px-4 py-2.5 bg-white border border-[#DDE3DC] rounded-xl text-sm font-semibold text-[#14532D] cursor-pointer"
          >
            {t('advancedMode')}
          </button>
        </div>
      </div>
    </main>
  );
};
