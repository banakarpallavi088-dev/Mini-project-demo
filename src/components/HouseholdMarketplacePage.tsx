import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Trash2, Check, X, ShieldAlert, Package, Pencil, Phone, ReceiptText, Languages } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile, formatIndianDate, formatINR } from '../utils/api';
import { LocationSelector } from './LocationSelector';
import { HOUSEHOLD_MARKET_CATEGORIES } from '../i18n/translations';
import { getDistrictNamesForState, getStates } from '../data/locations';
import type { MarketplaceListing, TransactionItem } from '../types';

const CONDITIONS = ['Like New', 'Good', 'Fair', 'Clean', 'Working'];
const HH_UNITS = ['items', 'Kilograms', 'Bags'];

interface MarketplaceRequestRow {
  id: string;
  listing_id: string;
  listing_title: string;
  category: string;
  price_inr: number;
  is_free: number;
  unit: string;
  proposed_quantity: number;
  message: string;
  status: string;
  seller_name?: string;
  buyer_name?: string;
  buyer_phone?: string;
  created_at: string;
}

export const HouseholdMarketplacePage: React.FC = () => {
  const { user, language, isOffline, lowBandwidth, setAuthModalOpen, showToast, t, tv, translateTexts } = useApp();
  const [items, setItems] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('');
  const [minQty, setMinQty] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [incoming, setIncoming] = useState<MarketplaceRequestRow[]>([]);
  const [outgoing, setOutgoing] = useState<MarketplaceRequestRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [activeTab, setActiveTab] = useState<'browse' | 'requests' | 'transactions'>('browse');

  // Optional per-listing translation toggle
  const [translatedIds, setTranslatedIds] = useState<Record<string, { title: string; description: string }>>({});
  const [showTranslatedMap, setShowTranslatedMap] = useState<Record<string, boolean>>({});

  // Detail & Edit state
  const [selectedItem, setSelectedItem] = useState<MarketplaceListing | null>(null);
  const [editingItem, setEditingItem] = useState<MarketplaceListing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editQty, setEditQty] = useState('1');
  const [editIsFree, setEditIsFree] = useState(true);
  const [editPrice, setEditPrice] = useState('0');
  const [editStatus, setEditStatus] = useState('Available');

  // Create form
  const [title, setTitle] = useState('');
  const [newCategory, setNewCategory] = useState<string>(HOUSEHOLD_MARKET_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('items');
  const [condition, setCondition] = useState('Good');
  const [isFree, setIsFree] = useState(true);
  const [priceInr, setPriceInr] = useState('0');
  const [state, setState] = useState(user?.state || 'Karnataka');
  const [district, setDistrict] = useState(user?.district || 'Bengaluru Urban');
  const [village, setVillage] = useState(user?.village || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [imageUrl, setImageUrl] = useState('');

  const allStates = useMemo(() => getStates(), []);
  const filterDistricts = useMemo(
    () => getDistrictNamesForState(stateFilter === 'All' ? 'Karnataka' : stateFilter),
    [stateFilter]
  );

  const loadListings = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (category !== 'All') params.set('category', category);
      if (stateFilter !== 'All') params.set('state', stateFilter);
      if (districtFilter.trim()) params.set('district', districtFilter.trim());
      if (minQty && Number(minQty) > 0) params.set('minQty', minQty);
      if (freeOnly) params.set('freeOnly', 'true');
      const res = await apiFetch<{ items: MarketplaceListing[] }>(`/api/marketplace?${params.toString()}`);
      setItems(res.items);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  const loadMyRequestsAndTx = async () => {
    if (!user) return;
    try {
      const [reqRes, txRes] = await Promise.all([
        apiFetch<{ incoming: MarketplaceRequestRow[]; outgoing: MarketplaceRequestRow[] }>('/api/marketplace/my/requests'),
        apiFetch<{ transactions: TransactionItem[] }>('/api/transactions'),
      ]);
      setIncoming(reqRes.incoming);
      setOutgoing(reqRes.outgoing);
      setTransactions(txRes.transactions.filter((tx) => tx.source_type === 'household'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadListings();
  }, [category, stateFilter, districtFilter, freeOnly]);

  useEffect(() => {
    loadMyRequestsAndTx();
  }, [user]);

  useEffect(() => {
    setShowTranslatedMap({});
    setTranslatedIds({});
  }, [language]);

  const toggleTranslateItem = async (item: MarketplaceListing) => {
    if (showTranslatedMap[item.id]) {
      setShowTranslatedMap((p) => ({ ...p, [item.id]: false }));
      return;
    }
    if (!translatedIds[item.id] && language !== 'en') {
      const map = await translateTexts([item.title, item.description], 'marketplace');
      setTranslatedIds((p) => ({
        ...p,
        [item.id]: {
          title: map[item.title] || item.title,
          description: map[item.description] || item.description,
        },
      }));
    }
    setShowTranslatedMap((p) => ({ ...p, [item.id]: true }));
  };

  const handlePhotoUpload = async (file: File) => {
    if (!user) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.72);
      const up = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: compressed.dataUrl }),
      });
      setImageUrl(up.url);
      showToast('success', t('actionSuccess'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      await apiFetch('/api/marketplace', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category: newCategory,
          description,
          quantity: Number(quantity),
          unit,
          condition,
          priceInr: isFree ? 0 : Number(priceInr),
          isFree,
          state,
          district,
          village,
          pincode,
          imageUrl,
        }),
      });
      showToast('success', t('actionSuccess'));
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setImageUrl('');
      loadListings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const openEdit = (item: MarketplaceListing) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditDesc(item.description);
    setEditQty(String(item.quantity));
    setEditIsFree(Boolean(item.is_free));
    setEditPrice(String(item.price_inr));
    setEditStatus(item.status || 'Available');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await apiFetch(`/api/marketplace/${editingItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          quantity: Number(editQty),
          isFree: editIsFree,
          priceInr: editIsFree ? 0 : Number(editPrice),
          status: editStatus,
        }),
      });
      showToast('success', t('actionSuccess'));
      setEditingItem(null);
      loadListings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleRequestItem = async (item: MarketplaceListing) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      await apiFetch(`/api/marketplace/${item.id}/request`, {
        method: 'POST',
        body: JSON.stringify({
          proposedQuantity: 1,
          message: `Interested in "${item.title}" (${item.district}).`,
        }),
      });
      showToast('success', t('actionSuccess'));
      setSelectedItem(null);
      loadMyRequestsAndTx();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleUpdateRequest = async (reqId: string, status: 'Accepted' | 'Rejected' | 'Completed') => {
    try {
      await apiFetch(`/api/marketplace/requests/${reqId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      showToast('success', t('actionSuccess'));
      loadMyRequestsAndTx();
      loadListings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/marketplace/${id}`, { method: 'DELETE' });
      showToast('info', t('actionSuccess'));
      loadListings();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('householdMarketSubtitle')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('householdMarketTitle')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 bg-white border border-[#DDE3DC] rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('browse')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeTab === 'browse' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('browseMarketTab')} (<span className="tabular-nums">{items.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeTab === 'requests' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('myOrdersTab')} (<span className="tabular-nums">{incoming.length + outgoing.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeTab === 'transactions' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('historyTab')} (<span className="tabular-nums">{transactions.length}</span>)
            </button>
          </div>
          <button
            type="button"
            disabled={isOffline}
            onClick={() => (user ? setShowCreate(!showCreate) : setAuthModalOpen(true))}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{t('createListing')}</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs sm:text-sm text-amber-900">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>{t('bioSafetyBanner')}</span>
      </div>

      {editingItem && (
        <form onSubmit={handleSaveEdit} className="bg-white border border-[#15803D] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">{t('editListing')}: {editingItem.title}</h2>
            <button type="button" onClick={() => setEditingItem(null)} className="text-xs text-slate-500 cursor-pointer">{t('cancelBtn')}</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('itemTitle')} *</label>
              <input type="text" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('conditionLabel')}</label>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                <option value="Available">{tv('Available')}</option>
                <option value="Reserved">{tv('Reserved')}</option>
                <option value="Exchanged">{tv('Exchanged')}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('descriptionLabel')} *</label>
            <textarea required rows={2} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('quantityLabel')} ({tv(editingItem.unit)})</label>
              <input type="number" min="1" step="any" required value={editQty} onChange={(e) => setEditQty(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
            <div className="pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input type="checkbox" checked={editIsFree} onChange={(e) => setEditIsFree(e.target.checked)} />
                {t('freeDonation')}
              </label>
            </div>
            {!editIsFree && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('priceInrLabel')}</label>
                <input type="number" min="0" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
              </div>
            )}
            <button type="submit" className="px-5 py-2 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
              {t('saveChanges')}
            </button>
          </div>
        </form>
      )}

      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDE3DC] rounded-2xl max-w-lg w-full overflow-hidden">
            {selectedItem.image_url && !lowBandwidth && (
              <img src={selectedItem.image_url} alt={selectedItem.title} referrerPolicy="no-referrer" className="w-full h-52 object-cover bg-[#EEF2ED]" />
            )}
            <div className="p-6 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">
                    {tv(selectedItem.category)} · {tv(selectedItem.condition)} · {tv(selectedItem.status)}
                    {selectedItem.is_demo ? ` · ${t('demoLabel')}` : ''}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {showTranslatedMap[selectedItem.id] && translatedIds[selectedItem.id]
                      ? translatedIds[selectedItem.id].title
                      : selectedItem.title}
                  </h2>
                </div>
                <button type="button" onClick={() => setSelectedItem(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {showTranslatedMap[selectedItem.id] && translatedIds[selectedItem.id]
                  ? translatedIds[selectedItem.id].description
                  : selectedItem.description}
              </p>
              {language !== 'en' && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleTranslateItem(selectedItem)}
                    className="inline-flex items-center gap-1 font-semibold text-[#14532D] hover:underline cursor-pointer"
                  >
                    <Languages className="w-3.5 h-3.5" />
                    {showTranslatedMap[selectedItem.id] ? t('showOriginal') : t('translateDescription')}
                  </button>
                  {showTranslatedMap[selectedItem.id] && (
                    <span className="text-slate-500 italic">{t('machineTranslatedNotice')}</span>
                  )}
                </div>
              )}
              <div className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] text-xs space-y-1.5">
                <div className="font-semibold text-slate-900 tabular-nums">
                  {t('availableQty')}: {selectedItem.quantity} {tv(selectedItem.unit)} · {selectedItem.is_free ? t('freeDonation') : formatINR(selectedItem.price_inr)}
                </div>
                <div className="text-slate-600">
                  {t('locationLabel')}: {selectedItem.village ? `${selectedItem.village}, ` : ''}{selectedItem.district}, {selectedItem.state} {selectedItem.pincode ? `(${selectedItem.pincode})` : ''}
                </div>
                <div className="flex items-center gap-1.5 text-[#14532D] font-medium pt-1">
                  <Phone className="w-3.5 h-3.5" />
                  <span>
                    {t('sellerLabel')}: {selectedItem.seller_name}{' '}
                    {user
                      ? selectedItem.seller_phone
                        ? `· ${selectedItem.seller_phone}`
                        : ''
                      : `· ${t('loginRequiredNotice')}`}
                  </span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSelectedItem(null)} className="px-4 py-2 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-700 cursor-pointer">
                  {t('closeBtn')}
                </button>
                {(!user || user.id !== selectedItem.user_id) && selectedItem.status === 'Available' && (
                  <button type="button" disabled={isOffline} onClick={() => handleRequestItem(selectedItem)} className="px-4 py-2 bg-[#14532D] text-white rounded-lg text-xs font-semibold cursor-pointer">
                    {t('requestItem')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">{t('createListing')}</h2>
            <button type="button" onClick={() => setShowCreate(false)} className="text-xs text-slate-500 cursor-pointer">{t('cancelBtn')}</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('itemTitle')} *</label>
              <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('categoryLabel')} *</label>
              <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                {HOUSEHOLD_MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{tv(c)}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('descriptionLabel')} *</label>
            <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('quantityLabel')} *</label>
              <input type="number" min="1" step="any" required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('unitLabel')}</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                {HH_UNITS.map((u) => (
                  <option key={u} value={u}>{tv(u)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('conditionLabel')}</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>{tv(cond)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                {t('isFreeItem')}
              </label>
            </div>
            {!isFree && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('priceInrLabel')}</label>
                <input type="number" min="0" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
              </div>
            )}
          </div>

          <LocationSelector
            value={{
              country: 'India',
              state,
              district,
              taluk: '',
              village,
              pincode,
            }}
            onChange={(loc) => {
              setState(loc.state);
              setDistrict(loc.district);
              setVillage(loc.village);
              setPincode(loc.pincode);
            }}
            showCountry
            showTaluk={false}
            showVillage
            showPincode
            required
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('uploadPhotoOptional')}</label>
              <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && handlePhotoUpload(e.target.files[0])} className="text-xs" />
            </div>
            <button type="submit" className="px-6 py-2.5 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
              {t('submitListing')}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'browse' && (
        <>
          <div className="bg-white border border-[#DDE3DC] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-center">
            <div className="lg:col-span-2 flex items-center gap-2 px-3 py-2 border border-[#DDE3DC] rounded-lg bg-[#F7F6F2]">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadListings()}
                placeholder={t('searchPlaceholder')}
                className="bg-transparent text-sm w-full focus:outline-none"
              />
            </div>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
              <option value="All">{t('allCategories')}</option>
              {HOUSEHOLD_MARKET_CATEGORIES.map((c) => <option key={c} value={c}>{tv(c)}</option>)}
            </select>
            <select
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setDistrictFilter('');
              }}
              className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
            >
              <option value="All">{t('allStates')}</option>
              {allStates.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white"
            >
              <option value="">{t('allDistricts')}</option>
              {filterDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="number" min="1" value={minQty} onChange={(e) => setMinQty(e.target.value)} placeholder={t('minQtyLabel')} className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />
                {t('freeOnlyLabel')}
              </label>
              <button type="button" onClick={loadListings} className="px-3 py-2 bg-[#14532D] text-white text-xs font-medium rounded-lg cursor-pointer">
                {t('filtersLabel')}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-72 bg-white border border-[#DDE3DC] rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-10 text-center space-y-2">
              <Package className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-semibold text-slate-800">{t('emptyListTitle')}</p>
              <p className="text-sm text-slate-500">{t('emptyListHint')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => {
                const isTr = Boolean(showTranslatedMap[item.id] && translatedIds[item.id]);
                return (
                  <article key={item.id} className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col justify-between">
                    <div>
                      {!lowBandwidth && (
                        <button type="button" onClick={() => setSelectedItem(item)} className="w-full h-44 bg-[#EEF2ED] relative overflow-hidden block text-left cursor-pointer">
                          {item.image_url ? (
                            <img src={item.image_url} alt={item.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">{tv(item.category)}</div>
                          )}
                        </button>
                      )}
                      <div className="p-5 space-y-2">
                        <div className="text-xs text-slate-500">
                          {tv(item.category)} · {tv(item.condition)} · {tv(item.status)}
                          {item.is_demo ? ` · ${t('demoLabel')}` : ''}
                        </div>
                        <button type="button" onClick={() => setSelectedItem(item)} className="text-left text-base font-bold text-slate-900 hover:text-[#14532D] cursor-pointer">
                          {isTr ? translatedIds[item.id].title : item.title}
                        </button>
                        <p className="text-xs sm:text-sm text-slate-600 line-clamp-2">
                          {isTr ? translatedIds[item.id].description : item.description}
                        </p>
                        {language !== 'en' && (
                          <button
                            type="button"
                            onClick={() => toggleTranslateItem(item)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] hover:underline cursor-pointer"
                          >
                            <Languages className="w-3 h-3" />
                            {isTr ? t('showOriginal') : t('translateDescription')}
                          </button>
                        )}
                        <div className="text-xs text-slate-500 pt-1 tabular-nums">
                          {item.quantity} {tv(item.unit)} · {item.district}, {item.state}
                        </div>
                      </div>
                    </div>
                    <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-base font-bold text-[#14532D] tabular-nums">
                        {item.is_free ? t('freeDonation') : formatINR(item.price_inr)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {user && (user.id === item.user_id || user.role === 'admin') && (
                          <>
                            <button type="button" onClick={() => openEdit(item)} className="p-2 text-slate-500 hover:text-[#14532D] cursor-pointer" title={t('editListing')}>
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => handleDelete(item.id)} className="p-2 text-slate-500 hover:text-red-700 cursor-pointer" title={t('deleteListing')}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {(!user || user.id !== item.user_id) && item.status === 'Available' && (
                          <button
                            type="button"
                            disabled={isOffline}
                            onClick={() => handleRequestItem(item)}
                            className="px-3.5 py-1.5 bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            {t('requestItem')}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'requests' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t('incomingRequests')}</h2>
            {incoming.length === 0 ? (
              <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
            ) : (
              incoming.map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-2 text-sm">
                  <div className="flex justify-between font-semibold">
                    <span>{r.listing_title}</span>
                    <span className="text-[#15803D]">{tv(r.status)}</span>
                  </div>
                  <p className="text-xs text-slate-600">{r.buyer_name} ({r.buyer_phone || '—'}) · {r.message}</p>
                  <div className="flex gap-2 pt-1">
                    {r.status === 'Pending' && (
                      <>
                        <button type="button" onClick={() => handleUpdateRequest(r.id, 'Accepted')} className="inline-flex items-center gap-1 px-3 py-1 bg-[#14532D] text-white text-xs rounded-lg cursor-pointer">
                          <Check className="w-3.5 h-3.5" /> {t('acceptAction')}
                        </button>
                        <button type="button" onClick={() => handleUpdateRequest(r.id, 'Rejected')} className="inline-flex items-center gap-1 px-3 py-1 bg-white border border-red-200 text-red-700 text-xs rounded-lg cursor-pointer">
                          <X className="w-3.5 h-3.5" /> {t('rejectAction')}
                        </button>
                      </>
                    )}
                    {r.status === 'Accepted' && (
                      <button type="button" onClick={() => handleUpdateRequest(r.id, 'Completed')} className="px-3 py-1 bg-[#15803D] text-white text-xs rounded-lg cursor-pointer">
                        {t('completeAction')}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">{t('outgoingRequests')}</h2>
            {outgoing.length === 0 ? (
              <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
            ) : (
              outgoing.map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-1 text-sm">
                  <div className="flex justify-between font-semibold">
                    <span>{r.listing_title}</span>
                    <span className="text-[#15803D]">{tv(r.status)}</span>
                  </div>
                  <p className="text-xs text-slate-600">{t('sellerLabel')}: {r.seller_name} · {r.is_free ? t('freeDonation') : formatINR(r.price_inr)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'transactions' && (
        <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-[#14532D]" />
            <h2 className="text-base font-bold text-slate-900">{t('historyTab')}</h2>
          </div>
          {!user ? (
            <p className="text-sm text-slate-500">{t('loginRequiredNotice')}</p>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                    <th className="py-2 pr-3">{t('itemTitle')}</th>
                    <th className="py-2 pr-3">{t('sellerLabel')}</th>
                    <th className="py-2 pr-3 text-right">{t('quantityLabel')}</th>
                    <th className="py-2 pr-3 text-right">{t('priceInrLabel')}</th>
                    <th className="py-2 text-right">{t('preferredDateLabel')}</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {tx.item_title}{tx.is_demo ? ` · ${t('demoLabel')}` : ''}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">{tx.seller_name} &rarr; {tx.buyer_name}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{tx.quantity} {tv(tx.unit)}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold text-[#14532D] tabular-nums">
                        {tx.amount_inr === 0 ? t('freeDonation') : formatINR(tx.amount_inr)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-slate-500 tabular-nums">{formatIndianDate(tx.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
};
