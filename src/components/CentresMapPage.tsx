import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { List, Map as MapIcon, Navigation, Phone, Clock, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../utils/api';
import { getDistrictNamesForState, getStates } from '../data/locations';
import type { RecyclingCentre } from '../types';

const CENTRE_CATEGORIES = [
  'Plastic recycling',
  'Paper recycling',
  'Glass recycling',
  'Metal recycling',
  'E-waste collection',
  'Composting',
  'Donation centres',
  'Agricultural processing facilities',
  'Authorised biomedical waste treatment facilities',
];

export const CentresMapPage: React.FC = () => {
  const { t, tv } = useApp();
  const [centres, setCentres] = useState<RecyclingCentre[]>([]);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [stateFilter, setStateFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('');
  const [category, setCategory] = useState('All');
  const [q, setQ] = useState('');
  const [pincode, setPincode] = useState('');
  const [selectedCentre, setSelectedCentre] = useState<RecyclingCentre | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const allStates = useMemo(() => getStates(), []);
  const districts = useMemo(
    () => getDistrictNamesForState(stateFilter === 'All' ? 'Karnataka' : stateFilter),
    [stateFilter]
  );

  const loadCentres = async () => {
    const params = new URLSearchParams();
    if (stateFilter !== 'All') params.set('state', stateFilter);
    if (districtFilter) params.set('district', districtFilter);
    if (category !== 'All') params.set('category', category);
    if (q) params.set('q', q);
    if (pincode) params.set('pincode', pincode);
    const res = await apiFetch<{ centres: RecyclingCentre[] }>(`/api/centres?${params.toString()}`);
    setCentres(res.centres);
    setSelectedCentre(res.centres[0] || null);
  };

  useEffect(() => {
    loadCentres();
  }, [stateFilter, districtFilter, category]);

  useEffect(() => {
    if (viewMode !== 'map' || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current).setView([14.5, 75.7], 6);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    const layer = markersLayerRef.current;
    if (layer) {
      layer.clearLayers();
      for (const c of centres) {
        const marker = L.circleMarker([c.lat, c.lng], {
          radius: 9,
          color: '#14532D',
          fillColor: c.category.toLowerCase().includes('biomedical') ? '#DC2626' : '#16A34A',
          fillOpacity: 0.85,
          weight: 2,
        });
        marker.bindPopup(
          `<strong>${c.name}</strong><br/>${tv(c.category)}<br/>${c.address}, ${c.district} (${c.pincode})<br/><em>${c.is_demo ? t('centresDemoBadge') : t('centresVerifiedBadge')}</em>`
        );
        marker.on('click', () => setSelectedCentre(c));
        marker.addTo(layer);
      }

      if (centres.length === 1) {
        mapInstanceRef.current.setView([centres[0].lat, centres[0].lng], 11);
      } else if (centres.length > 1) {
        const bounds = L.latLngBounds(centres.map((c) => [c.lat, c.lng] as [number, number]));
        mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30] });
      }
    }
  }, [centres, viewMode, tv, t]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#15803D]">{t('centresSubtitle')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('centresTitle')}</h1>
        </div>
        <div className="inline-flex p-1 bg-white border border-[#DDE3DC] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              viewMode === 'map' ? 'bg-[#14532D] text-white' : 'text-slate-600'
            }`}
          >
            <MapIcon className="w-4 h-4" /> {t('navCentres')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
              }
              setViewMode('list');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              viewMode === 'list' ? 'bg-[#14532D] text-white' : 'text-slate-600'
            }`}
          >
            <List className="w-4 h-4" /> {t('browseMarketTab')}
          </button>
        </div>
      </div>

      {/* Search & 31 Karnataka District Filters */}
      <div className="bg-white border border-[#DDE3DC] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="flex items-center gap-2 px-3 py-2 border border-[#DDE3DC] rounded-lg bg-[#F7F6F2]">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCentres()}
            placeholder={t('centresSearchPlaceholder')}
            className="bg-transparent text-sm w-full focus:outline-none"
          />
        </div>
        <input
          type="text"
          value={pincode}
          onChange={(e) => setPincode(e.target.value)}
          placeholder={t('locPincode')}
          className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm tabular-nums"
        />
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
          {districts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 border border-[#DDE3DC] rounded-lg text-sm bg-white">
          <option value="All">{t('allCategories')}</option>
          {CENTRE_CATEGORIES.map((c) => <option key={c} value={c}>{tv(c)}</option>)}
        </select>
        <button type="button" onClick={loadCentres} className="px-4 py-2 bg-[#14532D] text-white text-sm font-semibold rounded-lg cursor-pointer">
          {t('filtersLabel')}
        </button>
      </div>

      {viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 bg-white border border-[#DDE3DC] rounded-2xl overflow-hidden min-h-[440px]">
            <div ref={mapContainerRef} className="w-full h-[460px]" />
          </div>
          <div className="lg:col-span-4 bg-white border border-[#DDE3DC] rounded-2xl p-5 flex flex-col justify-between space-y-4">
            {selectedCentre ? (
              <div className="space-y-3">
                <div className="text-xs font-medium text-amber-800">
                  {selectedCentre.is_demo ? t('centresDemoBadge') : t('centresVerifiedBadge')} · {tv(selectedCentre.category)}
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selectedCentre.name}</h2>
                <p className="text-sm text-slate-600 tabular-nums">
                  {selectedCentre.address}, {selectedCentre.district}, {selectedCentre.state} — {selectedCentre.pincode}
                </p>
                <div className="text-xs text-slate-700 space-y-1.5 pt-2 border-t border-slate-100">
                  <div>
                    <strong>{t('centresAcceptedWaste')}:</strong>{' '}
                    {selectedCentre.acceptedWaste.map((w) => tv(w)).join(', ')}
                  </div>
                  <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#15803D]" /> {selectedCentre.phone}</div>
                  <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#15803D]" /> {t('centresHours')}: {selectedCentre.opening_hours}</div>
                </div>
                <a
                  href={`https://www.openstreetmap.org/directions?to=${selectedCentre.lat}%2C${selectedCentre.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532D] text-white text-xs font-semibold rounded-lg mt-2"
                >
                  <Navigation className="w-3.5 h-3.5" /> {t('navCentres')}
                </a>
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t('centresNoResults')}</p>
            )}
            <div className="pt-3 border-t border-[#DDE3DC] text-xs text-slate-500 tabular-nums">
              {centres.length} {t('resultsCountLabel')}
            </div>
          </div>
        </div>
      ) : centres.length === 0 ? (
        <div className="bg-white border border-[#DDE3DC] rounded-2xl p-10 text-center text-sm text-slate-500">
          {t('centresNoResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {centres.map((c) => (
            <div key={c.id} className="bg-white border border-[#DDE3DC] rounded-2xl p-5 space-y-2">
              <div className="text-xs text-amber-800 font-medium">
                {c.is_demo ? t('centresDemoBadge') : t('centresVerifiedBadge')} · {tv(c.category)}
              </div>
              <h3 className="text-base font-bold text-slate-900">{c.name}</h3>
              <p className="text-sm text-slate-600 tabular-nums">{c.address}, {c.district}, {c.state} ({c.pincode})</p>
              <div className="text-xs text-slate-700">
                {t('centresAcceptedWaste')}: {c.acceptedWaste.map((w) => tv(w)).join(', ')}
              </div>
              <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
                <span>{c.opening_hours}</span>
                <a
                  href={`https://www.openstreetmap.org/directions?to=${c.lat}%2C${c.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#14532D] hover:underline"
                >
                  {t('navCentres')} &rarr;
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
};
