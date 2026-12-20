import React from 'react';
import { useApp } from '../context/AppContext';

export const Footer: React.FC = () => {
  const { setRoute, t } = useApp();

  return (
    <footer className="bg-white border-t border-[#DDE3DC] mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
        <div className="space-y-2">
          <div className="text-lg font-bold text-[#14532D]">{t('brandName')}</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {t('tagline')} {t('footerMission')}
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-900">{t('footerModules')}</div>
          <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600">
            <button type="button" onClick={() => setRoute('agri-marketplace')} className="text-left hover:text-[#14532D] cursor-pointer">{t('navAgriMarket')}</button>
            <button type="button" onClick={() => setRoute('marketplace')} className="text-left hover:text-[#14532D] cursor-pointer">{t('navHouseholdMarket')}</button>
            <button type="button" onClick={() => setRoute('reuse')} className="text-left hover:text-[#14532D] cursor-pointer">{t('navReuse')}</button>
            <button type="button" onClick={() => setRoute('pickups')} className="text-left hover:text-[#14532D] cursor-pointer">{t('navPickups')}</button>
            <button type="button" onClick={() => setRoute('centres')} className="text-left hover:text-[#14532D] cursor-pointer">{t('navCentres')}</button>
            <button type="button" onClick={() => setRoute('biomedical')} className="text-left hover:text-[#14532D] cursor-pointer">{t('navBiomedical')}</button>
          </div>
        </div>

        <div className="space-y-2 text-xs text-slate-600">
          <div className="font-bold text-slate-900">{t('footerCompliance')}</div>
          <p>{t('footerComplianceText')}</p>
          <p className="text-slate-500">{t('footerDemoNotice')}</p>
        </div>
      </div>
    </footer>
  );
};
