import type { LanguageCode } from '../types';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  speechLocale: string;
  regionHint: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', speechLocale: 'en-IN', regionHint: 'All India' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', speechLocale: 'kn-IN', regionHint: 'Karnataka' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', speechLocale: 'hi-IN', regionHint: 'North & Central India' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', speechLocale: 'te-IN', regionHint: 'Andhra & Telangana' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', speechLocale: 'ta-IN', regionHint: 'Tamil Nadu' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', speechLocale: 'ml-IN', regionHint: 'Kerala' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', speechLocale: 'mr-IN', regionHint: 'Maharashtra' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', speechLocale: 'bn-IN', regionHint: 'West Bengal & Tripura' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', speechLocale: 'gu-IN', regionHint: 'Gujarat' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', speechLocale: 'pa-IN', regionHint: 'Punjab' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia', speechLocale: 'or-IN', regionHint: 'Odisha' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese', speechLocale: 'as-IN', regionHint: 'Assam' },
];

// Extensible architecture registry for all 22 Eighth Schedule Indian languages
export const SCHEDULED_22_ROADMAP = [
  'Assamese', 'Bengali', 'Bodo', 'Dogri', 'Gujarati', 'Hindi', 'Kannada', 'Kashmiri',
  'Konkani', 'Maithili', 'Malayalam', 'Manipuri', 'Marathi', 'Nepali', 'Odia', 'Punjabi',
  'Sanskrit', 'Santali', 'Sindhi', 'Tamil', 'Telugu', 'Urdu',
];
