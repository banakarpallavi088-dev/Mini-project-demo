import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  History,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile, formatIndianDate } from '../utils/api';
import type { PageRoute } from '../types';

const WASTE_CATEGORIES = [
  'Plastic',
  'Paper',
  'Cardboard',
  'Glass',
  'Metal',
  'Organic waste',
  'E-waste',
  'Textile waste',
  'Construction waste',
  'Agricultural waste',
  'Biomedical waste',
  'Hazardous household waste',
];

interface AiResult {
  identifiedObject: string;
  likelyMaterial: string;
  category: string;
  wasteType: string;
  confidenceScore: number;
  isLowConfidence: boolean;
  segregationInstructions: string;
  reusePossibilities: string;
  recyclingRecommendations: string;
  safeDisposalInstructions: string;
  recommendedModule: string;
  safetyDisclaimer: string;
  isDemoAi: boolean;
}

interface HistoryRow {
  id: string;
  identified_object: string;
  likely_material: string;
  category: string;
  confidence_score: number;
  is_demo_ai: number;
  user_confirmed: number;
  created_at: string;
}

export const AiIdentifierPage: React.FC = () => {
  const { user, language, isOffline, setRoute, showToast, speakText, t, tv, translateTexts } = useApp();
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [resultId, setResultId] = useState<string>('');
  const [result, setResult] = useState<AiResult | null>(null);
  const [geminiMissing, setGeminiMissing] = useState(false);
  const [manualCategory, setManualCategory] = useState('Plastic');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [txMap, setTxMap] = useState<Record<string, string>>({});
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadHistory = () => {
    if (!user) return;
    apiFetch<{ history: HistoryRow[] }>('/api/ai/history')
      .then((res) => setHistory(res.history))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, [user]);

  useEffect(() => {
    if (language === 'en') {
      setTxMap({});
      return;
    }
    const texts: string[] = [
      ...WASTE_CATEGORIES,
      ...history.flatMap((h) => [h.identified_object, h.likely_material, h.category]),
    ];
    if (result) {
      texts.push(
        result.identifiedObject,
        result.likelyMaterial,
        result.category,
        result.wasteType,
        result.segregationInstructions,
        result.reusePossibilities,
        result.recyclingRecommendations,
        result.safeDisposalInstructions,
        result.safetyDisclaimer
      );
    }
    translateTexts(texts, 'ai-vision').then(setTxMap);
  }, [language, history, result, translateTexts]);

  const tr = (text: string) => {
    if (!text) return '';
    if (language === 'en') return text;
    if (txMap[text] && txMap[text] !== text) return txMap[text];
    const fromDict = tv(text);
    return fromDict !== text ? fromDict : txMap[text] || text;
  };

  const handleFile = async (file: File) => {
    try {
      const compressed = await compressImageFile(file, 1024, 0.75);
      setPreviewUrl(compressed.dataUrl);
      setMimeType(compressed.mimeType);
      setResult(null);
      setGeminiMissing(false);
      setFeedbackSent(false);
    } catch {
      showToast('error', t('actionFailed'));
    }
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('error', t('actionFailed'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch {
      showToast('error', t('actionFailed'));
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
      setPreviewUrl(dataUrl);
      setMimeType('image/jpeg');
      setResult(null);
      setFeedbackSent(false);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const runAnalysis = async (allowDemoFallback = false) => {
    if (!previewUrl) {
      showToast('error', t('validationRequired'));
      return;
    }
    if (isOffline) {
      showToast('error', t('offlineNotice'));
      return;
    }
    setAnalyzing(true);
    setGeminiMissing(false);
    try {
      const res = await apiFetch<{ id: string; result: AiResult }>('/api/ai/identify-waste', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType,
          language,
          allowDemoFallback,
        }),
      });
      setResultId(res.id);
      setResult(res.result);
      setManualCategory(res.result.category || 'Plastic');
      loadHistory();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('actionFailed');
      if (msg.includes('GEMINI_NOT_CONFIGURED') || msg.includes('AI_SERVICE_BUSY') || msg.includes('high demand')) {
        setGeminiMissing(true);
      } else {
        showToast('error', msg);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const submitFeedback = async (accurate: boolean) => {
    if (!user) {
      showToast('info', t('loginRequiredNotice'));
      return;
    }
    try {
      await apiFetch('/api/ai/feedback', {
        method: 'POST',
        body: JSON.stringify({
          identificationId: resultId,
          isAccurate: accurate,
          correctedCategory: accurate ? result?.category : manualCategory,
          comment: accurate ? 'Confirmed accurate' : `User corrected to ${manualCategory}`,
        }),
      });
      setFeedbackSent(true);
      showToast('success', t('aiFeedbackThanks'));
      loadHistory();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const getTargetRouteForCategory = (cat: string, rec?: string): { route: PageRoute; label: string } => {
    const c = cat.toLowerCase();
    if (c.includes('biomedical')) return { route: 'biomedical', label: t('navBiomedical') };
    if (c.includes('agricultural')) return { route: 'agri-marketplace', label: t('navAgriMarket') };
    if (c.includes('organic')) return { route: 'reuse', label: t('navReuse') };
    if (c.includes('e-waste') || c.includes('hazardous')) return { route: 'centres', label: t('navCentres') };
    if (rec === 'marketplace') return { route: 'marketplace', label: t('navHouseholdMarket') };
    return { route: 'centres', label: t('navCentres') };
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#15803D]">{t('navSmartAi')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('aiScanTitle')}</h1>
        <p className="text-sm text-slate-600 max-w-3xl">{t('aiScanSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload & Camera Panel */}
        <div className="lg:col-span-5 bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className="border-2 border-dashed border-[#DDE3DC] hover:border-[#15803D] rounded-xl p-6 text-center bg-[#F7F6F2] transition-colors"
          >
            {cameraActive ? (
              <div className="space-y-3">
                <video ref={videoRef} autoPlay playsInline className="w-full rounded-lg bg-black max-h-64 object-cover" />
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="px-4 py-2 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {t('aiCameraBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      streamRef.current?.getTracks().forEach((tr) => tr.stop());
                      setCameraActive(false);
                    }}
                    className="px-4 py-2 bg-white border border-[#DDE3DC] text-sm rounded-lg cursor-pointer"
                  >
                    {t('cancelBtn')}
                  </button>
                </div>
              </div>
            ) : previewUrl ? (
              <div className="space-y-3">
                <img src={previewUrl} alt={t('wastePhotoLabel')} className="w-full max-h-64 object-contain rounded-lg mx-auto" />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl('');
                    setResult(null);
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-red-700 cursor-pointer"
                >
                  {t('clearFilters')}
                </button>
              </div>
            ) : (
              <div className="space-y-2 py-4">
                <Upload className="w-8 h-8 text-[#15803D] mx-auto" />
                <p className="text-sm font-medium text-slate-800">{t('aiUploadBtn')}</p>
                <p className="text-xs text-slate-500">{t('lowBandwidthLabel')}</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#EEF2ED] hover:bg-[#DDE3DC] text-[#14532D] rounded-lg text-sm font-semibold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{t('aiUploadBtn')}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
            </label>
            <button
              type="button"
              onClick={startCamera}
              className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white border border-[#DDE3DC] hover:border-[#15803D] text-slate-800 rounded-lg text-sm font-semibold cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{t('aiCameraBtn')}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!previewUrl || analyzing || isOffline}
            onClick={() => runAnalysis(false)}
            className="w-full py-3 bg-[#14532D] hover:bg-[#166534] text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {analyzing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <span>{analyzing ? t('aiAnalyzing') : t('aiAnalyzeBtn')}</span>
          </button>

          {geminiMissing && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
              <div className="text-xs font-semibold text-amber-900">{t('demoLabel')}</div>
              <p className="text-xs text-amber-800">{t('actionFailed')}</p>
              <button
                type="button"
                onClick={() => runAnalysis(true)}
                className="px-3 py-1.5 bg-amber-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {t('aiDemoPreviewBtn')}
              </button>
            </div>
          )}
        </div>

        {/* Classification Result */}
        <div className="lg:col-span-7 bg-white border border-[#DDE3DC] rounded-2xl p-6">
          {!result ? (
            <div className="py-10 text-center space-y-4">
              <p className="text-base font-semibold text-slate-800">{t('aiScanTitle')}</p>
              <div className="flex flex-wrap justify-center gap-2 max-w-lg mx-auto">
                {WASTE_CATEGORIES.map((c) => (
                  <span key={c} className="px-2.5 py-1 rounded border border-[#DDE3DC] bg-[#F7F6F2] text-xs text-slate-700">
                    {tr(c)}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#DDE3DC]">
                <div>
                  <div className="text-xs text-slate-500">
                    {result.isDemoAi ? t('demoLabel') : t('verifiedLabel')} · {tr(result.wasteType)}
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 mt-0.5">{tr(result.identifiedObject)}</h2>
                  <p className="text-sm text-[#15803D] font-medium mt-0.5">
                    {t('aiCategory')}: {tr(result.category)} · {t('aiLikelyMaterial')}: {tr(result.likelyMaterial)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs text-slate-500">{t('aiConfidence')}</div>
                    <div className="text-lg font-bold tabular-nums text-slate-900">
                      {result.isDemoAi ? t('demoLabel') : `${Math.round(result.confidenceScore)}%`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        `${tr(result.identifiedObject)}. ${tr(result.category)}. ${tr(result.segregationInstructions)}. ${tr(result.safeDisposalInstructions)}`
                      )
                    }
                    className="p-2.5 rounded-lg bg-[#EEF2ED] text-[#14532D] hover:bg-[#DDE3DC] cursor-pointer"
                    title={t('readAloud')}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {result.isLowConfidence && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-sm text-amber-900">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>{t('aiLowConfidenceWarn')}</div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="font-semibold text-slate-900 mb-1">{t('aiSegregation')}</div>
                  <p className="text-slate-700">{tr(result.segregationInstructions)}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="font-semibold text-slate-900 mb-1">{t('aiReuseIdeas')}</div>
                  <p className="text-slate-700">{tr(result.reusePossibilities)}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="font-semibold text-slate-900 mb-1">{t('aiRecycling')}</div>
                  <p className="text-slate-700">{tr(result.recyclingRecommendations)}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC]">
                  <div className="font-semibold text-slate-900 mb-1">{t('aiSafeDisposal')}</div>
                  <p className="text-slate-700">{tr(result.safeDisposalInstructions)}</p>
                </div>
              </div>

              {result.safetyDisclaimer && (
                <p className="text-xs text-slate-500">{tr(result.safetyDisclaimer)}</p>
              )}

              {/* Connected Action Link & Feedback */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DDE3DC]">
                {(() => {
                  const target = getTargetRouteForCategory(result.category, result.recommendedModule);
                  return (
                    <button
                      type="button"
                      onClick={() => setRoute(target.route)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <span>{target.label}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-2">
                  {feedbackSent ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                      <CheckCircle2 className="w-4 h-4" /> {t('aiFeedbackThanks')}
                    </span>
                  ) : (
                    <>
                      <span className="text-xs text-slate-500">{t('aiConfirmAccuracy')}</span>
                      <button
                        type="button"
                        onClick={() => submitFeedback(true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EEF2ED] text-[#14532D] rounded-lg text-xs font-medium cursor-pointer"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" /> {t('aiAccurateYes')}
                      </button>
                      <select
                        value={manualCategory}
                        onChange={(e) => setManualCategory(e.target.value)}
                        className="px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs bg-white"
                      >
                        {WASTE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {tr(c)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => submitFeedback(false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#DDE3DC] text-slate-700 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" /> {t('aiAccurateNo')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Identification History */}
      {user && history.length > 0 && (
        <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <History className="w-4 h-4 text-[#15803D]" />
            <h2>{t('aiHistoryTitle')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                  <th className="py-2 pr-4">{t('aiDetectedObject')}</th>
                  <th className="py-2 pr-4">{t('aiLikelyMaterial')}</th>
                  <th className="py-2 pr-4">{t('aiCategory')}</th>
                  <th className="py-2 pr-4 text-right">{t('aiConfidence')}</th>
                  <th className="py-2 text-right">{t('preferredDateLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-slate-100 hover:bg-[#F7F6F2]">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{tr(h.identified_object)}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{tr(h.likely_material)}</td>
                    <td className="py-2.5 pr-4 text-[#15803D] font-medium">{tr(h.category)}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{Math.round(h.confidence_score)}%</td>
                    <td className="py-2.5 text-right text-slate-500 tabular-nums">{formatIndianDate(h.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
};
