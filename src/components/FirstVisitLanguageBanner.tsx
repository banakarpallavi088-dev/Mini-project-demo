import React from 'react';
import { Globe, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';

export const FirstVisitLanguageBanner: React.FC = () => {
  const { language, languageConfirmed, setLanguage, t } = useApp();

  if (languageConfirmed) return null;

  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === language);

  return (
    <section
      aria-label={t('languageLabel')}
      className="bg-white border-b border-[#DDE3DC]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-[#EEF2ED] text-[#14532D] shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#14532D]">
                {t('welcomeLangTitle')}
              </h2>
              <p className="text-sm text-slate-600">
                {t('welcomeLangSubtitle')} · {t('chooseLanguageHelp')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLanguage(language, true)}
            className="self-start md:self-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-lg hover:bg-[#166534] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {t('dismiss')} ({currentLang?.nativeName})
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code, true)}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#14532D] border-[#14532D] text-white'
                    : 'bg-[#F7F6F2] border-[#DDE3DC] text-slate-900 hover:border-[#15803D] hover:bg-[#EEF2ED]'
                }`}
              >
                <div className="text-base font-semibold leading-tight">{lang.nativeName}</div>
                <div className={`text-xs mt-0.5 ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {lang.englishName} · {lang.regionHint}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
