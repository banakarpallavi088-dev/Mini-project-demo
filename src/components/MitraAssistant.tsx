import React, { useEffect, useState } from 'react';
import { ArrowRight, MessageCircle, Mic, MicOff, Send, Volume2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../utils/api';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import type { PageRoute } from '../types';

interface MitraMessage {
  role: 'user' | 'assistant';
  text: string;
  suggestedModule?: string;
  suggestedActionLabel?: string;
  matchedRecords?: string[];
  isDemoAi?: boolean;
}

export const MitraAssistant: React.FC = () => {
  const {
    user,
    language,
    mitraOpen,
    mitraInitialQuery,
    setMitraOpen,
    setRoute,
    speakText,
    showToast,
    t,
  } = useApp();

  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ route: PageRoute; label: string } | null>(null);
  const [messages, setMessages] = useState<MitraMessage[]>([]);

  useEffect(() => {
    if (mitraInitialQuery) {
      setInput(mitraInitialQuery);
    }
  }, [mitraInitialQuery]);

  const samplePrompts = [t('mitraSample1'), t('mitraSample2'), t('mitraSample3')];

  const getLocalizedRouteLabel = (mod?: string, fallbackLabel?: string) => {
    switch (mod) {
      case 'marketplace':
        return t('navHouseholdMarket');
      case 'agri-marketplace':
        return t('navAgriMarket');
      case 'reuse':
        return t('navReuse');
      case 'pickups':
        return t('navPickups');
      case 'ai-identify':
        return t('navSmartAi');
      case 'centres':
        return t('navCentres');
      case 'challenges':
        return t('navChallenges');
      case 'biomedical':
        return t('navBiomedical');
      case 'dashboard':
        return t('navImpact');
      case 'admin':
        return t('navAdmin');
      default:
        return fallbackLabel || t('confirmBtn');
    }
  };

  const startVoiceCapture = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechNotice(t('actionFailed'));
      showToast('info', t('actionFailed'));
      return;
    }

    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
    const recognition = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    })();

    recognition.lang = langMeta?.speechLocale || 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    setSpeechNotice(`${t('mitraListening')} (${langMeta?.nativeName || language})`);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setInput(transcript);
      setSpeechNotice('');
      setListening(false);
    };
    recognition.onerror = () => {
      setListening(false);
      setSpeechNotice(t('actionFailed'));
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  };

  const handleSend = async (customText?: string) => {
    const query = (customText ?? input).trim();
    if (!query) return;
    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setInput('');
    setLoading(true);
    setPendingAction(null);

    try {
      const res = await apiFetch<{
        reply: string;
        suggestedModule: string;
        suggestedActionLabel: string;
        matchedRecordsSummary: string[];
        isDemoAi: boolean;
      }>('/api/ai/mitra', {
        method: 'POST',
        body: JSON.stringify({
          query,
          language,
          userState: user?.state,
          userDistrict: user?.district,
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          suggestedModule: res.suggestedModule,
          suggestedActionLabel: res.suggestedActionLabel,
          matchedRecords: res.matchedRecordsSummary,
          isDemoAi: res.isDemoAi,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : t('actionFailed'),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const currentLangNative = SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeName || 'English';

  return (
    <>
      {!mitraOpen && (
        <button
          type="button"
          onClick={() => setMitraOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 bg-[#14532D] hover:bg-[#166534] text-white rounded-full shadow-lg text-sm font-semibold cursor-pointer"
        >
          <MessageCircle className="w-5 h-5" />
          <span>{t('mitraTitle')}</span>
        </button>
      )}

      {mitraOpen && (
        <aside
          aria-label={t('mitraTitle')}
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md bg-white border border-[#DDE3DC] rounded-2xl shadow-2xl flex flex-col max-h-[82vh]"
        >
          <div className="px-4 py-3.5 bg-[#14532D] text-white rounded-t-2xl flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">{t('mitraTitle')}</div>
              <div className="text-[11px] text-emerald-100">
                {t('mitraSubtitle')} ({currentLangNative})
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMitraOpen(false)}
              aria-label={t('closeBtn')}
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F6F2]">
            {/* Always localize the initial greeting cleanly on language switch */}
            <div className="flex flex-col items-start">
              <div className="max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed bg-white border border-[#DDE3DC] text-slate-800">
                <p>{t('mitraWelcome')}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => speakText(t('mitraWelcome'))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> {t('readAloud')}
                  </button>
                </div>
              </div>
            </div>

            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-white border border-[#DDE3DC] text-slate-800'
                  }`}
                >
                  {m.isDemoAi && (
                    <div className="text-[10px] font-semibold text-amber-700 mb-1">
                      {t('mitraMatchedRecords')}
                    </div>
                  )}
                  <p>{m.text}</p>
                  {m.matchedRecords && m.matchedRecords.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                      <div className="text-[10px] font-semibold text-[#15803D]">{t('mitraMatchedRecords')}</div>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {m.matchedRecords.map((rec, i) => (
                          <li key={i}>• {rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {m.role === 'assistant' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => speakText(m.text)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> {t('readAloud')}
                      </button>
                      {m.suggestedModule && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              route: m.suggestedModule as PageRoute,
                              label: getLocalizedRouteLabel(m.suggestedModule, m.suggestedActionLabel),
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline cursor-pointer"
                        >
                          {getLocalizedRouteLabel(m.suggestedModule, m.suggestedActionLabel)}{' '}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && <div className="text-xs text-slate-500">{t('loadingLabel')}</div>}
          </div>

          {pendingAction && (
            <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-amber-950">{pendingAction.label}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRoute(pendingAction.route);
                    setPendingAction(null);
                  }}
                  className="px-2.5 py-1 bg-[#14532D] text-white font-semibold rounded cursor-pointer"
                >
                  {t('confirmBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="px-2 py-1 text-slate-600 cursor-pointer"
                >
                  {t('cancelBtn')}
                </button>
              </div>
            </div>
          )}

          {/* Quick Sample Queries in active language */}
          <div className="px-3 py-2 border-t border-[#DDE3DC] bg-white flex gap-1.5 overflow-x-auto">
            {samplePrompts.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => handleSend(sp)}
                className="px-2.5 py-1 bg-[#F7F6F2] hover:bg-[#EEF2ED] border border-[#DDE3DC] rounded-md text-[11px] text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {sp.length > 34 ? `${sp.slice(0, 34)}...` : sp}
              </button>
            ))}
          </div>

          {/* Input + Voice Controls */}
          <div className="p-3 border-t border-[#DDE3DC] bg-white rounded-b-2xl space-y-1.5">
            {speechNotice && <div className="text-[11px] text-[#15803D]">{speechNotice}</div>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={startVoiceCapture}
                title={t('voiceSpeakBtn')}
                className={`p-2.5 rounded-lg border cursor-pointer ${
                  listening
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-[#EEF2ED] border-[#DDE3DC] text-[#14532D]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={t('mitraPlaceholder')}
                className="flex-1 px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm focus:outline-none focus:border-[#15803D]"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={loading || !input.trim()}
                aria-label={t('confirmBtn')}
                className="p-2.5 bg-[#14532D] text-white rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
