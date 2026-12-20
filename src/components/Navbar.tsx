import React, { useEffect, useState } from 'react';
import { Bell, Globe, Menu, Mic, ShieldAlert, User, WifiOff, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import type { LanguageCode, PageRoute } from '../types';

export const Navbar: React.FC = () => {
  const {
    user,
    language,
    mode,
    route,
    isOffline,
    lowBandwidth,
    notifications,
    setRoute,
    setLanguage,
    setMode,
    setLowBandwidth,
    setAuthModalOpen,
    openMitraWithQuery,
    markNotificationRead,
    logout,
    t,
    translateTexts,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [translatedNotifs, setTranslatedNotifs] = useState<Record<string, string>>({});

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!notifOpen || language === 'en' || notifications.length === 0) return;
    translateTexts(notifications.map((n) => n.message), 'notifications').then(setTranslatedNotifs);
  }, [notifOpen, language, notifications, translateTexts]);

  const primaryNav: Array<{ id: PageRoute; label: string }> = [
    { id: 'home', label: t('navHome') },
    { id: 'agri-marketplace', label: t('navMarketplaces') },
    { id: 'ai-identify', label: t('navSmartAi') },
    { id: 'pickups', label: t('navPickups') },
    { id: 'dashboard', label: t('navImpact') },
  ];

  const secondaryModules: Array<{ id: PageRoute; label: string }> = [
    { id: 'marketplace', label: t('navHouseholdMarket') },
    { id: 'agri-marketplace', label: t('navAgriMarket') },
    { id: 'reuse', label: t('navReuse') },
    { id: 'centres', label: t('navCentres') },
    { id: 'challenges', label: t('navChallenges') },
    { id: 'biomedical', label: t('navBiomedical') },
  ];
  if (user?.role === 'admin') {
    secondaryModules.push({ id: 'admin', label: t('navAdmin') });
  }

  return (
    <div className="w-full">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#DDE3DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setRoute('home')}
            className="text-xl font-bold tracking-tight text-[#14532D] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#15803D] rounded cursor-pointer"
          >
            {t('brandName')}
          </button>

          <nav className="hidden lg:flex items-center gap-6" aria-label={t('navHome')}>
            {primaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-1 transition-colors cursor-pointer ${
                  route === item.id
                    ? 'text-[#14532D] border-b-2 border-[#15803D]'
                    : 'text-slate-600 hover:text-[#14532D]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setRoute('dashboard')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#14532D] hover:bg-[#166534] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span className="max-w-[130px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-[#14532D] hover:bg-[#166534] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('signIn')}
              </button>
            )}
            <button
              type="button"
              aria-label={t('navHome')}
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg border border-[#DDE3DC] text-slate-700 hover:bg-[#EEF2ED] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#DDE3DC] bg-white px-4 py-4 space-y-2">
            {[...primaryNav, ...secondaryModules.filter((s) => !primaryNav.some((p) => p.id === s.id))].map((item) => (
              <button
                key={`${item.id}-${item.label}`}
                type="button"
                onClick={() => {
                  setRoute(item.id);
                  setMobileOpen(false);
                }}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-base font-medium ${
                  route === item.id ? 'bg-[#EEF2ED] text-[#14532D]' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50"
              >
                {t('signOut')}
              </button>
            )}
          </div>
        )}
      </header>

      {/* Workspace Sub-Bar */}
      <div className="bg-[#EEF2ED] border-b border-[#DDE3DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm">
            {secondaryModules.map((mod) => (
              <button
                key={`${mod.id}-${mod.label}`}
                type="button"
                onClick={() => setRoute(mod.id)}
                className={`whitespace-nowrap shrink-0 font-medium transition-colors cursor-pointer ${
                  route === mod.id ? 'text-[#14532D] underline underline-offset-4' : 'text-slate-600 hover:text-[#14532D]'
                }`}
              >
                {mod.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center p-0.5 bg-white border border-[#DDE3DC] rounded-lg">
              <button
                type="button"
                onClick={() => setMode('simple')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  mode === 'simple' ? 'bg-[#14532D] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('simpleMode')}
              </button>
              <button
                type="button"
                onClick={() => setMode('advanced')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  mode === 'advanced' ? 'bg-[#14532D] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('advancedMode')}
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 bg-white border border-[#DDE3DC] rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700">
              <Globe className="w-3.5 h-3.5 text-[#15803D]" />
              <select
                aria-label={t('languageLabel')}
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode, true)}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.englishName})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => openMitraWithQuery('')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#DDE3DC] hover:border-[#15803D] rounded-lg text-xs font-medium text-[#14532D] whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{t('voiceSpeakBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => setLowBandwidth(!lowBandwidth)}
              title={t('lowBandwidthLabel')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer ${
                lowBandwidth
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-[#DDE3DC] text-slate-600 hover:text-slate-900'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span className="max-w-[110px] truncate">{t('accessibilityTitle').split('&')[0]}</span>
            </button>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  aria-label={t('notificationsLabel')}
                  onClick={() => setNotifOpen(!notifOpen)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#DDE3DC] rounded-lg text-xs font-medium text-slate-700 hover:border-[#15803D] cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{unreadCount}</span>
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-white border border-[#DDE3DC] rounded-xl shadow-lg p-3 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                      <span className="text-xs font-semibold text-slate-800">{t('notificationsLabel')}</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {t('closeBtn')}
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">{t('noNotifications')}</p>
                    ) : (
                      <div className="space-y-2">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              if (n.link_module) setRoute(n.link_module as PageRoute);
                              setNotifOpen(false);
                            }}
                            className={`w-full text-left p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                              n.is_read ? 'bg-white text-slate-600' : 'bg-[#EEF2ED] text-slate-900 font-medium'
                            }`}
                          >
                            <p>{language === 'en' ? n.message : translatedNotifs[n.message] || n.message}</p>
                            <span className="text-[11px] text-slate-400 tabular-nums">{n.created_at.slice(0, 10)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {user && (
              <button
                type="button"
                onClick={logout}
                className="text-xs font-medium text-slate-600 hover:text-red-700 px-2 py-1 cursor-pointer"
              >
                {t('signOut')}
              </button>
            )}
          </div>
        </div>
      </div>

      {isOffline && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs sm:text-sm text-amber-900 flex items-center justify-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{t('offlineNotice')}</span>
        </div>
      )}
    </div>
  );
};
