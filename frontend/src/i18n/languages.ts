/** Interface languages of Math Academy. French is the default and the fallback. */
export const LANGUAGES = [
  { code: 'fr', label: 'Français', dir: 'ltr', locale: 'fr-FR' },
  { code: 'en', label: 'English', dir: 'ltr', locale: 'en-GB' },
  // ar-MA formats numbers with Western digits, as used in Moroccan schools
  { code: 'ar', label: 'العربية', dir: 'rtl', locale: 'ar-MA' },
] as const;

export type Language = (typeof LANGUAGES)[number]['code'];
export type Direction = 'ltr' | 'rtl';

export const DEFAULT_LANGUAGE: Language = 'fr';
export const LANGUAGE_STORAGE_KEY = 'mathacademy.language';

export function languageInfo(code: string | undefined) {
  const base = (code ?? DEFAULT_LANGUAGE).split('-')[0];
  return LANGUAGES.find((l) => l.code === base) ?? LANGUAGES[0];
}

export const isLanguage = (code: string): code is Language => LANGUAGES.some((l) => l.code === code);
