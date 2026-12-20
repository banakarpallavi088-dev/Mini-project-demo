import type { LanguageCode } from '../types';
import { EN, type TranslationKeys } from './keys';
import { KN, TE } from './packs/south1';
import { TA, ML } from './packs/south2';
import { HI, MR } from './packs/northWest1';
import { GU, PA } from './packs/northWest2';
import { BN, OR, AS } from './packs/east';

export type { TranslationKeys };
export {
  AGRI_CATEGORIES,
  HOUSEHOLD_PICKUP_CATEGORIES,
  HOUSEHOLD_MARKET_CATEGORIES,
  PICKUP_UNITS,
  translateValue,
} from './values';

export const ALL_TRANSLATIONS: Record<LanguageCode, TranslationKeys> = {
  en: EN,
  kn: KN,
  hi: HI,
  te: TE,
  ta: TA,
  ml: ML,
  mr: MR,
  bn: BN,
  gu: GU,
  pa: PA,
  or: OR,
  as: AS,
};

export function getTranslation(lang: LanguageCode, key: keyof TranslationKeys): string {
  const pack = ALL_TRANSLATIONS[lang];
  if (pack && pack[key]) {
    return pack[key];
  }
  return EN[key];
}
