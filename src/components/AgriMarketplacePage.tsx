import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Sprout, Calculator, Check, Trash2, Pencil, X, Phone, ReceiptText, Languages } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile, convertAgriWeightKg, formatIndianDate, formatINR } from '../utils/api';
import { LocationSelector } from './LocationSelector';
import { AGRI_CATEGORIES, PICKUP_UNITS } from '../i18n/translations';
import { getDistrictNamesForState, getStates, getTaluksForDistrict } from '../data/locations';
import type { AgriListing, TransactionItem } from '../types';

interface AgriOrderRow {
  id: string;
  listing_id: string;
  listing_title: string;
  material_type: string;
  quantity: number;
  unit: string;
  total_price_inr: number;
  status: string;
  farmer_name?: string;
  buyer_name?: string;
  buyer_phone?: string;
  district?: string;
  state?: string;
}

export const AgriMarketplacePage: React.FC = () => {
  const { user, language, isOffline, lowBandwidth, setAuthModalOpen, showToast, t, tv, translateTexts } = useApp();
  const [items, setItems] = useState<AgriListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'browse' | 'orders'>('browse');
  const [showCreate, setShowCreate] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [material, setMaterial] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('');
  const [talukFilter, setTalukFilter] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minQty, setMinQty] = useState('');

  // Optional description translations
  const [translatedIds, setTranslatedIds] = useState<Record<string, { title: string; description: string }>>({});
  const [showTranslatedMap, setShowTranslatedMap] = useState<Record<string, boolean>>({});

  // Orders & Transactions
  const [sales, setSales] = useState<AgriOrderRow[]>([]);
  const [purchases, setPurchases] = useState<AgriOrderRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [orderQtyMap, setOrderQtyMap] = useState<Record<string, string>>({});

  // Detail & Edit state
  const [selectedItem, setSelectedItem] = useState<AgriListing | null>(null);
  const [editingItem, setEditingItem] = useState<AgriListing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editQty, setEditQty] = useState('100');
  const [editPrice, setEditPrice] = useState('8');
  const [editCondition, setEditCondition] = useState('Dry & Clean');
  const [editMoisture, setEditMoisture] = useState('12');
  const [editStatus, setEditStatus] = useState('Available');

  // Create Form
  const [materialType, setMaterialType] = useState<string>(AGRI_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('100');
  const [unit, setUnit] = useState('Kilograms');
  const [pricePerUnit, setPricePerUnit] = useState('8');
  const [condition, setCondition] = useState('Dry & Clean');
  const [moisturePercent, setMoisturePercent] = useState('12');
  const [state, setState] = useState(user?.state || 'Karnataka');
  const [district, setDistrict] = useState(user?.district || 'Mandya');
  const [taluk, setTaluk] = useState(user?.taluk || '');
  const [village, setVillage] = useState(user?.village || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [imageUrl, setImageUrl] = useState('');

  const allStates = useMemo(() => getStates(), []);
  const filterDistricts = useMemo(
    () => getDistrictNamesForState(stateFilter === 'All' ? 'Karnataka' : stateFilter),
    [stateFilter]
  );
  const filterTaluks = useMemo(
    () => (districtFilter ? getTaluksForDistrict(stateFilter === 'All' ? 'Karnataka' : stateFilter, districtFilter) : []),
    [stateFilter, districtFilter]
  );

  const loadItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (material !== 'All') params.set('material', material);
      if (stateFilter !== 'All') params.set('state', stateFilter);
      if (districtFilter) params.set('district', districtFilter);
      if (talukFilter) params.set('taluk', talukFilter);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (minQty && Number(minQty) > 0) params.set('minQty', minQty);
      const res = await apiFetch<{ items: AgriListing[] }>(`/api/agri-marketplace?${params.toString()}`);
      setItems(res.items);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  const loadOrdersAndTx = async () => {
    if (!user) return;
    try {
      const [ordRes, txRes] = await Promise.all([
        apiFetch<{ sales: AgriOrderRow[]; purchases: AgriOrderRow[] }>('/api/agri-marketplace/my/orders'),
        apiFetch<{ transactions: TransactionItem[] }>('/api/transactions'),
      ]);
      setSales(ordRes.sales);
      setPurchases(ordRes.purchases);
      setTransactions(txRes.transactions.filter((tx) => tx.source_type === 'agricultural'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadItems();
  }, [material, stateFilter, districtFilter, talukFilter]);

  useEffect(() => {
    loadOrdersAndTx();
  }, [user]);

  useEffect(() => {
    setShowTranslatedMap({});
    setTranslatedIds({});
  }, [language]);

  const toggleTranslateItem = async (item: AgriListing) => {
    if (showTranslatedMap[item.id]) {
      setShowTranslatedMap((p) => ({ ...p, [item.id]: false }));
      return;
    }
    if (!translatedIds[item.id] && language !== 'en') {
      const map = await translateTexts([item.title, item.description], 'agri-marketplace');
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
      await apiFetch('/api/agri-marketplace', {
        method: 'POST',
        body: JSON.stringify({
          materialType,
          title,
          description,
          quantity: Number(quantity),
          unit,
          pricePerUnitInr: Number(pricePerUnit),
          condition,
          moisturePercent: Number(moisturePercent),
          state,
          district,
          taluk,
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
      loadItems();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const openEdit = (item: AgriListing) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditDesc(item.description);
    setEditQty(String(item.quantity));
    setEditPrice(String(item.price_per_unit_inr));
    setEditCondition(item.condition || 'Dry & Clean');
    setEditMoisture(String(item.moisture_percent ?? 12));
    setEditStatus(item.status || 'Available');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await apiFetch(`/api/agri-marketplace/${editingItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          quantity: Number(editQty),
          pricePerUnitInr: Number(editPrice),
          condition: editCondition,
          moisturePercent: Number(editMoisture),
          status: editStatus,
        }),
      });
      showToast('success', t('actionSuccess'));
      setEditingItem(null);
      loadItems();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleOrder = async (item: AgriListing) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const qty = Number(orderQtyMap[item.id] || Math.min(10, item.quantity));
    try {
      const res = await apiFetch<{ totalPriceInr: number }>(`/api/agri-marketplace/${item.id}/order`, {
        method: 'POST',
        body: JSON.stringify({
          quantity: qty,
          message: `Purchase inquiry for ${qty} ${item.unit} of ${item.material_type} (${item.district}).`,
        }),
      });
      showToast('success', `${t('actionSuccess')} (${formatINR(res.totalPriceInr)})`);
      setSelectedItem(null);
      loadOrdersAndTx();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleOrderStatus = async (orderId: string, status: 'Accepted' | 'Rejected' | 'Completed') => {
    try {
      await apiFetch(`/api/agri-marketplace/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      showToast('success', t('actionSuccess'));
      loadOrdersAndTx();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/agri-marketplace/${id}`, { method: 'DELETE' });
      showToast('info', t('actionSuccess'));
      loadItems();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : t('actionFailed'));
    }
  };

  const conversionPreview = convertAgriWeightKg(Number(quantity) || 0, unit);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('agriMarketSubtitle')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('agriMarketTitle')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 bg-white border border-[#DDE3DC] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('browse')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === 'browse' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('browseMarketTab')} (<span className="tabular-nums">{items.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === 'orders' ? 'bg-[#14532D] text-white' : 'text-slate-600'
              }`}
            >
              {t('myOrdersTab')} (<span className="tabular-nums">{sales.length + purchases.length}</span>)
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
                <option value="Sold">{tv('Sold')}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('descriptionLabel')} *</label>
            <textarea required rows={2} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('quantityLabel')} ({tv(editingItem.unit)})</label>
              <input type="number" min="1" step="any" required value={editQty} onChange={(e) => setEditQty(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('pricePerUnitLabel')}</label>
              <input type="number" min="0" required value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('conditionLabel')}</label>
              <input type="text" value={editCondition} onChange={(e) => setEditCondition(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('moistureLabel')} (%)</label>
              <input type="number" min="0" max="100" value={editMoisture} onChange={(e) => setEditMoisture(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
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
                    {tv(selectedItem.material_type)} · {t('moistureLabel')} ~{selectedItem.moisture_percent}% · {tv(selectedItem.status)}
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
              {(() => {
                const conv = convertAgriWeightKg(selectedItem.quantity, selectedItem.unit);
                return (
                  <div className="p-3.5 rounded-xl bg-[#EEF2ED] border border-[#DDE3DC] text-xs space-y-1.5 tabular-nums">
                    <div className="font-semibold text-[#14532D]">
                      {selectedItem.quantity} {tv(selectedItem.unit)} = {conv.kg} kg / {conv.quintals} {tv('Quintals')} / {conv.tonnes} {tv('Tonnes')}
                    </div>
                    <div className="text-slate-700">
                      {formatINR(selectedItem.price_per_unit_inr)} / {tv(selectedItem.unit)} · {t('conditionLabel')}: {selectedItem.condition}
                    </div>
                    <div className="text-slate-600">
                      {t('locationLabel')}: {selectedItem.village ? `${selectedItem.village}, ` : ''}{selectedItem.taluk ? `${selectedItem.taluk}, ` : ''}{selectedItem.district}, {selectedItem.state} {selectedItem.pincode ? `(${selectedItem.pincode})` : ''}
                    </div>
                    <div className="flex items-center gap-1.5 text-[#14532D] font-medium pt-1">
                      <Phone className="w-3.5 h-3.5" />
                      <span>
                        {t('farmerLabel')}: {selectedItem.farmer_name}{' '}
                        {user
                          ? selectedItem.farmer_phone
                            ? `· ${selectedItem.farmer_phone}`
                            : ''
                          : `· ${t('loginRequiredNotice')}`}
                      </span>
                    </div>
                  </div>
                );
              })()}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSelectedItem(null)} className="px-4 py-2 border border-[#DDE3DC] rounded-lg text-xs font-semibold text-slate-700 cursor-pointer">
                  {t('closeBtn')}
                </button>
                {(!user || user.id !== selectedItem.farmer_id) && (
                  <button type="button" disabled={isOffline} onClick={() => handleOrder(selectedItem)} className="px-4 py-2 bg-[#14532D] text-white rounded-lg text-xs font-semibold cursor-pointer">
                    {t('buyRequest')}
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('materialTypeLabel')} *</label>
              <select value={materialType} onChange={(e) => setMaterialType(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                {AGRI_CATEGORIES.map((m) => <option key={m} value={m}>{tv(m)}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('itemTitle')} *</label>
              <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('quantityLabel')} *</label>
              <input type="number" min="1" step="any" required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('unitLabel')} *</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
                {PICKUP_UNITS.map((u) => <option key={u} value={u}>{tv(u)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('pricePerUnitLabel')}</label>
              <input type="number" min="0" required value={pricePerUnit} onChange={(e) => setPricePerUnit(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('conditionLabel')}</label>
              <input type="text" value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('moistureLabel')} (%)</label>
              <input type="number" min="0" max="100" value={moisturePercent} onChange={(e) => setMoisturePercent(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums" />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#EEF2ED] text-xs text-[#14532D] flex items-center gap-2 tabular-nums">
            <Calculator className="w-4 h-4 shrink-0" />
            <span>
              {t('weightHelperLabel')}: <strong>{conversionPreview.kg} kg</strong> = {conversionPreview.quintals} {tv('Quintals')} = {conversionPreview.tonnes} {tv('Tonnes')} · {formatINR((Number(quantity) || 0) * (Number(pricePerUnit) || 0))}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('descriptionLabel')} *</label>
            <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm" />
          </div>

          <LocationSelector
            value={{
              country: 'India',
              state,
              district,
              taluk,
              village,
              pincode,
            }}
            onChange={(loc) => {
              setState(loc.state);
              setDistrict(loc.district);
              setTaluk(loc.taluk);
              setVillage(loc.village);
              setPincode(loc.pincode);
            }}
            showCountry
            showTaluk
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

      {tab === 'browse' ? (
        <>
          <div className="bg-white border border-[#DDE3DC] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-2.5">
            <div className="lg:col-span-2 flex items-center gap-2 px-3 py-2 border border-[#DDE3DC] rounded-lg bg-[#F7F6F2]">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadItems()}
                placeholder={t('searchPlaceholder')}
                className="bg-transparent text-sm w-full focus:outline-none"
              />
            </div>
            <select value={material} onChange={(e) => setMaterial(e.target.value)} className="px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-xs sm:text-sm bg-white">
              <option value="All">{t('allCategories')}</option>
              {AGRI_CATEGORIES.map((m) => <option key={m} value={m}>{tv(m)}</option>)}
            </select>
            <select
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setDistrictFilter('');
                setTalukFilter('');
              }}
              className="px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-xs sm:text-sm bg-white"
            >
              <option value="All">{t('allStates')}</option>
              {allStates.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setTalukFilter('');
              }}
              className="px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-xs sm:text-sm bg-white"
            >
              <option value="">{t('allDistricts')}</option>
              {filterDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={talukFilter}
              onChange={(e) => setTalukFilter(e.target.value)}
              disabled={!districtFilter || filterTaluks.length === 0}
              className="px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-xs sm:text-sm bg-white disabled:opacity-50"
            >
              <option value="">{t('allTaluks')}</option>
              {filterTaluks.map((tk) => <option key={tk.name} value={tk.name}>{tk.name}</option>)}
            </select>
            <input type="number" min="1" value={minQty} onChange={(e) => setMinQty(e.target.value)} placeholder={t('minQtyLabel')} className="px-2.5 py-2 border border-[#DDE3DC] rounded-lg text-xs sm:text-sm tabular-nums" />
            <div className="flex gap-1.5">
              <input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder={t('maxPriceLabel')} className="w-20 px-2 py-2 border border-[#DDE3DC] rounded-lg text-xs tabular-nums" />
              <button type="button" onClick={loadItems} className="flex-1 px-2.5 py-2 bg-[#14532D] text-white text-xs font-medium rounded-lg cursor-pointer">
                {t('filtersLabel')}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => <div key={n} className="h-72 bg-white border border-[#DDE3DC] rounded-2xl animate-pulse" />)}
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-10 text-center space-y-2">
              <Sprout className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-semibold text-slate-800">{t('emptyListTitle')}</p>
              <p className="text-sm text-slate-500">{t('emptyListHint')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => {
                const conv = convertAgriWeightKg(item.quantity, item.unit);
                const isTr = Boolean(showTranslatedMap[item.id] && translatedIds[item.id]);
                return (
                  <article key={item.id} className="bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden flex flex-col justify-between">
                    <div>
                      {!lowBandwidth && (
                        <button type="button" onClick={() => setSelectedItem(item)} className="w-full h-44 bg-[#EEF2ED] block cursor-pointer">
                          {item.image_url ? (
                            <img src={item.image_url} alt={item.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-sm text-[#14532D]">{tv(item.material_type)}</div>
                          )}
                        </button>
                      )}
                      <div className="p-5 space-y-2">
                        <div className="text-xs text-slate-500">
                          {tv(item.material_type)} · {t('moistureLabel')} ~{item.moisture_percent}% · {tv(item.status)}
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
                        <div className="text-xs text-slate-700 pt-1 tabular-nums">
                          {t('availableQty')}: <strong>{item.quantity} {tv(item.unit)}</strong> ({conv.kg} kg / {conv.quintals} {tv('Quintals')})
                        </div>
                        <div className="text-xs text-slate-500">
                          {t('farmerLabel')}: {item.farmer_name} · {item.village ? `${item.village}, ` : ''}{item.taluk ? `${item.taluk}, ` : ''}{item.district}, {item.state}
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-slate-100 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-base font-bold text-[#14532D] tabular-nums">
                          {formatINR(item.price_per_unit_inr)} / {tv(item.unit)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {user && (user.id === item.farmer_id || user.role === 'admin') && (
                            <>
                              <button type="button" onClick={() => openEdit(item)} className="text-slate-400 hover:text-[#14532D] cursor-pointer p-1" title={t('editListing')}>
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button type="button" onClick={() => handleDelete(item.id)} className="text-slate-400 hover:text-red-700 cursor-pointer p-1" title={t('deleteListing')}>
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      {(!user || user.id !== item.farmer_id) && (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            max={item.quantity}
                            value={orderQtyMap[item.id] ?? String(Math.min(10, item.quantity))}
                            onChange={(e) => setOrderQtyMap((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            className="w-20 px-2.5 py-1.5 border border-[#DDE3DC] rounded-lg text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            disabled={isOffline}
                            onClick={() => handleOrder(item)}
                            className="flex-1 py-1.5 px-3 bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            {t('buyRequest')}
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">{t('incomingRequests')}</h2>
              {sales.length === 0 ? (
                <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
              ) : (
                sales.map((o) => (
                  <div key={o.id} className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-2 text-sm">
                    <div className="flex justify-between font-semibold">
                      <span>{o.listing_title}</span>
                      <span className="text-[#15803D]">{tv(o.status)}</span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {o.buyer_name} ({o.buyer_phone || '—'}) · {o.quantity} {tv(o.unit)} · {formatINR(o.total_price_inr)}
                    </p>
                    <div className="flex gap-2">
                      {o.status === 'Pending' && (
                        <button type="button" onClick={() => handleOrderStatus(o.id, 'Accepted')} className="inline-flex items-center gap-1 px-3 py-1 bg-[#14532D] text-white text-xs rounded-lg cursor-pointer">
                          <Check className="w-3.5 h-3.5" /> {t('acceptAction')}
                        </button>
                      )}
                      {o.status === 'Accepted' && (
                        <button type="button" onClick={() => handleOrderStatus(o.id, 'Completed')} className="px-3 py-1 bg-[#15803D] text-white text-xs rounded-lg cursor-pointer">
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
              {purchases.length === 0 ? (
                <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
              ) : (
                purchases.map((o) => (
                  <div key={o.id} className="p-3.5 rounded-xl bg-[#F7F6F2] border border-[#DDE3DC] space-y-1 text-sm">
                    <div className="flex justify-between font-semibold">
                      <span>{o.listing_title}</span>
                      <span className="text-[#15803D]">{tv(o.status)}</span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {t('farmerLabel')}: {o.farmer_name} · {o.quantity} {tv(o.unit)} · {formatINR(o.total_price_inr)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <section className="bg-white border border-[#DDE3DC] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <ReceiptText className="w-5 h-5 text-[#14532D]" />
              <h2 className="text-base font-bold text-slate-900">{t('historyTab')}</h2>
            </div>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-500">{t('emptyListTitle')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#DDE3DC] text-xs text-slate-500">
                      <th className="py-2 pr-3">{t('itemTitle')}</th>
                      <th className="py-2 pr-3">{t('farmerLabel')}</th>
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
                        <td className="py-2.5 pr-3 text-right font-semibold text-[#14532D] tabular-nums">{formatINR(tx.amount_inr)}</td>
                        <td className="py-2.5 text-right text-xs text-slate-500 tabular-nums">{formatIndianDate(tx.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
