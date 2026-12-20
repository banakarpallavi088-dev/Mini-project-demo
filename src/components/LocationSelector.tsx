import React, { useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import {
  COUNTRY_NAME,
  getDistrictNamesForState,
  getSamplePincodeForTaluk,
  getStates,
  getTaluksForDistrict,
  getTownsForTaluk,
} from '../data/locations';
import { useApp } from '../context/AppContext';

export interface LocationValue {
  country?: string;
  state: string;
  district: string;
  taluk: string;
  village: string;
  pincode: string;
  lat?: number | null;
  lng?: number | null;
}

interface LocationSelectorProps {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  showCountry?: boolean;
  showTaluk?: boolean;
  showVillage?: boolean;
  showPincode?: boolean;
  showGps?: boolean;
  required?: boolean;
  compact?: boolean;
}

export const LocationSelector: React.FC<LocationSelectorProps> = ({
  value,
  onChange,
  showCountry = true,
  showTaluk = true,
  showVillage = true,
  showPincode = true,
  showGps = false,
  required = false,
  compact = false,
}) => {
  const { t, showToast } = useApp();
  const [manualVillage, setManualVillage] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const states = getStates();
  const districts = getDistrictNamesForState(value.state);
  const taluks = getTaluksForDistrict(value.state, value.district);
  const towns = getTownsForTaluk(value.state, value.district, value.taluk);

  const isCustomVillageValue = Boolean(value.village && towns.length > 0 && !towns.includes(value.village));
  const useManualInput = manualVillage || towns.length === 0 || isCustomVillageValue;

  const handleStateChange = (nextState: string) => {
    const nextDistricts = getDistrictNamesForState(nextState);
    const nextDistrict = nextDistricts[0] || '';
    const nextTaluks = getTaluksForDistrict(nextState, nextDistrict);
    const nextTaluk = nextTaluks[0]?.name || '';
    const nextTowns = getTownsForTaluk(nextState, nextDistrict, nextTaluk);
    const nextSamplePin = getSamplePincodeForTaluk(nextState, nextDistrict, nextTaluk);
    onChange({
      ...value,
      country: COUNTRY_NAME,
      state: nextState,
      district: nextDistrict,
      taluk: nextTaluk,
      village: nextTowns[0] || '',
      pincode: nextSamplePin || value.pincode,
    });
    setManualVillage(false);
  };

  const handleDistrictChange = (nextDistrict: string) => {
    const nextTaluks = getTaluksForDistrict(value.state, nextDistrict);
    const nextTaluk = nextTaluks[0]?.name || '';
    const nextTowns = getTownsForTaluk(value.state, nextDistrict, nextTaluk);
    const nextSamplePin = getSamplePincodeForTaluk(value.state, nextDistrict, nextTaluk);
    onChange({
      ...value,
      district: nextDistrict,
      taluk: nextTaluk,
      village: nextTowns[0] || '',
      pincode: nextSamplePin || '',
    });
    setManualVillage(false);
  };

  const handleTalukChange = (nextTaluk: string) => {
    const nextTowns = getTownsForTaluk(value.state, value.district, nextTaluk);
    const nextSamplePin = getSamplePincodeForTaluk(value.state, value.district, nextTaluk);
    onChange({
      ...value,
      taluk: nextTaluk,
      village: nextTowns[0] || '',
      pincode: nextSamplePin || value.pincode,
    });
    setManualVillage(false);
  };

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('error', t('locGpsNotSupported'));
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const lat = Math.round(pos.coords.latitude * 100000) / 100000;
        const lng = Math.round(pos.coords.longitude * 100000) / 100000;
        onChange({ ...value, lat, lng });
        showToast('success', `${t('locGpsDetected')}: ${lat}, ${lng}`);
      },
      () => {
        setGpsLoading(false);
        showToast('info', t('locGpsFailed'));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const inputClass = compact
    ? 'w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 focus:border-[#1B4332] focus:outline-none'
    : 'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-[#1B4332] focus:outline-none';

  const labelClass = compact
    ? 'mb-1 block text-[11px] font-semibold text-gray-700'
    : 'mb-1 block text-xs font-semibold text-gray-700';

  return (
    <div className="space-y-3">
      <div className={`grid gap-3 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
        {showCountry && (
          <div>
            <label className={labelClass}>{t('locCountry')}</label>
            <select
              value={value.country || COUNTRY_NAME}
              onChange={(e) => onChange({ ...value, country: e.target.value })}
              className={inputClass}
            >
              <option value={COUNTRY_NAME}>{t('locIndia')}</option>
            </select>
          </div>
        )}

        <div>
          <label className={labelClass}>{t('locState')}</label>
          <select
            value={value.state}
            onChange={(e) => handleStateChange(e.target.value)}
            required={required}
            className={inputClass}
          >
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>
            {t('locDistrict')}{' '}
            {value.state === 'Karnataka' && (
              <span className="font-normal text-emerald-700 tabular-nums">({districts.length})</span>
            )}
          </label>
          <select
            value={value.district}
            onChange={(e) => handleDistrictChange(e.target.value)}
            required={required}
            className={inputClass}
          >
            <option value="">{t('locSelectDistrict')}</option>
            {districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
            {value.district && !districts.includes(value.district) && (
              <option value={value.district}>{value.district}</option>
            )}
          </select>
        </div>

        {showTaluk && (
          <div>
            <label className={labelClass}>{t('locTaluk')}</label>
            {taluks.length > 0 ? (
              <select
                value={value.taluk}
                onChange={(e) => handleTalukChange(e.target.value)}
                className={inputClass}
              >
                <option value="">{t('locSelectTaluk')}</option>
                {taluks.map((tk) => (
                  <option key={tk.name} value={tk.name}>
                    {tk.name}
                  </option>
                ))}
                {value.taluk && !taluks.some((tk) => tk.name === value.taluk) && (
                  <option value={value.taluk}>{value.taluk}</option>
                )}
              </select>
            ) : (
              <input
                type="text"
                value={value.taluk}
                onChange={(e) => onChange({ ...value, taluk: e.target.value })}
                placeholder={t('locTaluk')}
                className={inputClass}
              />
            )}
          </div>
        )}

        {showVillage && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-gray-700">{t('locVillageTown')}</label>
              {towns.length > 0 && (
                <button
                  type="button"
                  onClick={() => setManualVillage(!useManualInput)}
                  className="text-[11px] font-semibold text-emerald-700 underline hover:text-emerald-900"
                >
                  {useManualInput ? t('locSelectFromList') : t('locEnterVillageManually')}
                </button>
              )}
            </div>
            {!useManualInput ? (
              <select
                value={value.village}
                onChange={(e) => onChange({ ...value, village: e.target.value })}
                className={inputClass}
              >
                <option value="">{t('locSelectTown')}</option>
                {towns.map((tw) => (
                  <option key={tw} value={tw}>
                    {tw}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={value.village}
                onChange={(e) => onChange({ ...value, village: e.target.value })}
                placeholder={t('locVillagePlaceholder')}
                className={inputClass}
              />
            )}
          </div>
        )}

        {showPincode && (
          <div>
            <label className={labelClass}>{t('locPincode')}</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={value.pincode}
              onChange={(e) => onChange({ ...value, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              placeholder="571401"
              className={`${inputClass} tabular-nums`}
            />
          </div>
        )}
      </div>

      {showGps && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
          >
            <Navigation className="h-3.5 w-3.5" />
            {gpsLoading ? t('loadingLabel') : t('locDetectGps')}
          </button>
          {value.lat != null && value.lng != null ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 tabular-nums">
              <MapPin className="h-3.5 w-3.5" />
              {value.lat.toFixed(4)}, {value.lng.toFixed(4)}
            </span>
          ) : (
            <span className="text-xs text-gray-500">{t('locGpsOptionalHint')}</span>
          )}
        </div>
      )}
    </div>
  );
};
