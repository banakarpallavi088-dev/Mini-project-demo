import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { InterfaceMode, LanguageCode, NotificationItem, PageRoute, UserProfile } from '../types';
import { apiFetch, setAuthToken } from '../utils/api';
import { getTranslation, translateValue, type TranslationKeys } from '../i18n/translations';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  user: UserProfile | null;
  language: LanguageCode;
  languageConfirmed: boolean;
  mode: InterfaceMode;
  route: PageRoute;
  isOffline: boolean;
  lowBandwidth: boolean;
  notifications: NotificationItem[];
  authModalOpen: boolean;
  mitraOpen: boolean;
  mitraInitialQuery: string;
  toasts: ToastMessage[];
  setRoute: (route: PageRoute) => void;
  setLanguage: (lang: LanguageCode, confirm?: boolean) => void;
  setMode: (mode: InterfaceMode) => void;
  setLowBandwidth: (val: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  openMitraWithQuery: (query?: string) => void;
  setMitraOpen: (open: boolean) => void;
  loginSuccess: (token: string, user: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  showToast: (type: 'success' | 'error' | 'info', text: string) => void;
  t: (key: keyof TranslationKeys) => string;
  tv: (raw: string | null | undefined) => string;
  translateTexts: (texts: string[], domain?: string) => Promise<Record<string, string>>;
  speakText: (text: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'wtw_preferred_language';
const LANG_CONFIRMED_KEY = 'wtw_language_confirmed';
const MODE_STORAGE_KEY = 'wtw_interface_mode';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
    return saved || 'en';
  });
  const [languageConfirmed, setLanguageConfirmed] = useState<boolean>(() => {
    return localStorage.getItem(LANG_CONFIRMED_KEY) === 'true';
  });
  const [mode, setModeState] = useState<InterfaceMode>(() => {
    const saved = localStorage.getItem(MODE_STORAGE_KEY) as InterfaceMode | null;
    return saved === 'simple' ? 'simple' : 'advanced';
  });
  const [route, setRouteState] = useState<PageRoute>('home');
  const [isOffline, setIsOffline] = useState<boolean>(() => !navigator.onLine);
  const [lowBandwidth, setLowBandwidth] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mitraOpen, setMitraOpen] = useState(false);
  const [mitraInitialQuery, setMitraInitialQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const dynamicCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const showToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(res.notifications);
    } catch {
      // Ignore if logged out
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      setUser(res.user);
      if (res.user.language) {
        setLanguageState(res.user.language);
        localStorage.setItem(LANG_STORAGE_KEY, res.user.language);
      }
      if (res.user.interface_mode) {
        setModeState(res.user.interface_mode);
        localStorage.setItem(MODE_STORAGE_KEY, res.user.interface_mode);
      }
      await refreshNotifications();
    } catch {
      // Not logged in
    }
  }, [refreshNotifications]);

  const setLanguage = useCallback(
    (lang: LanguageCode, confirm = true) => {
      setLanguageState(lang);
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      if (confirm) {
        setLanguageConfirmed(true);
        localStorage.setItem(LANG_CONFIRMED_KEY, 'true');
      }
      if (user) {
        apiFetch('/api/auth/preferences', {
          method: 'PUT',
          body: JSON.stringify({ language: lang }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const setMode = useCallback(
    (nextMode: InterfaceMode) => {
      setModeState(nextMode);
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
      if (user) {
        apiFetch('/api/auth/preferences', {
          method: 'PUT',
          body: JSON.stringify({ interfaceMode: nextMode }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const setRoute = useCallback((next: PageRoute) => {
    setRouteState(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const t = useCallback((key: keyof TranslationKeys) => getTranslation(language, key), [language]);
  const tv = useCallback((raw: string | null | undefined) => translateValue(language, raw), [language]);

  const loginSuccess = useCallback(
    (token: string, profile: UserProfile) => {
      setAuthToken(token);
      setUser(profile);
      const nextLang = profile.language || language || 'en';
      setLanguageState(nextLang);
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      setLanguageConfirmed(true);
      localStorage.setItem(LANG_CONFIRMED_KEY, 'true');
      setModeState(profile.interface_mode || 'advanced');
      localStorage.setItem(MODE_STORAGE_KEY, profile.interface_mode || 'advanced');
      setAuthModalOpen(false);
      refreshNotifications();
      showToast('success', `${getTranslation(nextLang, 'myAccount')}: ${profile.name}`);
    },
    [language, refreshNotifications, showToast]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    setRouteState('home');
    showToast('info', `${getTranslation(language, 'signOut')} — ${getTranslation(language, 'actionSuccess')}`);
  }, [language, showToast]);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    } catch {
      // ignore
    }
  }, []);

  const openMitraWithQuery = useCallback((query = '') => {
    setMitraInitialQuery(query);
    setMitraOpen(true);
  }, []);

  const translateTexts = useCallback(
    async (texts: string[], domain = 'general'): Promise<Record<string, string>> => {
      const unique = Array.from(new Set(texts.map((item) => item?.trim()).filter(Boolean))) as string[];
      const result: Record<string, string> = {};
      if (unique.length === 0) return result;
      if (language === 'en') {
        for (const item of unique) result[item] = item;
        return result;
      }

      const missing: string[] = [];
      for (const item of unique) {
        const cacheKey = `${language}::${item}`;
        const cached = dynamicCacheRef.current.get(cacheKey);
        if (cached) {
          result[item] = cached;
        } else {
          missing.push(item);
          result[item] = item;
        }
      }

      if (missing.length === 0 || isOffline) {
        return result;
      }

      try {
        const chunkSize = 24;
        for (let i = 0; i < missing.length; i += chunkSize) {
          const chunk = missing.slice(i, i + chunkSize);
          const res = await apiFetch<{ translations: Record<string, string> }>('/api/translate', {
            method: 'POST',
            body: JSON.stringify({ texts: chunk, targetLang: language, domain }),
          });
          if (res.translations) {
            for (const orig of chunk) {
              const translated = res.translations[orig] || orig;
              dynamicCacheRef.current.set(`${language}::${orig}`, translated);
              result[orig] = translated;
            }
          }
        }
      } catch {
        // Fallback safely to original strings without breaking UI
      }
      return result;
    },
    [language, isOffline]
  );

  const speakText = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        showToast('info', `${getTranslation(language, 'voiceSpeakBtn')}: ${getTranslation(language, 'actionFailed')}`);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const localeMap: Record<LanguageCode, string> = {
        en: 'en-IN',
        kn: 'kn-IN',
        hi: 'hi-IN',
        te: 'te-IN',
        ta: 'ta-IN',
        ml: 'ml-IN',
        mr: 'mr-IN',
        bn: 'bn-IN',
        gu: 'gu-IN',
        pa: 'pa-IN',
        or: 'or-IN',
        as: 'as-IN',
      };
      utter.lang = localeMap[language] || 'en-IN';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    },
    [language, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        language,
        languageConfirmed,
        mode,
        route,
        isOffline,
        lowBandwidth,
        notifications,
        authModalOpen,
        mitraOpen,
        mitraInitialQuery,
        toasts,
        setRoute,
        setLanguage,
        setMode,
        setLowBandwidth,
        setAuthModalOpen,
        openMitraWithQuery,
        setMitraOpen,
        loginSuccess,
        logout,
        refreshUser,
        refreshNotifications,
        markNotificationRead,
        showToast,
        t,
        tv,
        translateTexts,
        speakText,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
