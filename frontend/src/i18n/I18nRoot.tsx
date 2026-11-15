import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Direction } from 'radix-ui';
import { languageInfo } from './languages';

/**
 * Top of the tree: re-renders the whole app when the language changes (no reload, state kept) and gives
 * Radix components (tabs, menus, dialogs) the reading direction, right to left for Arabic.
 */
export function I18nRoot({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const { dir } = languageInfo(i18n.resolvedLanguage);
  return <Direction.Provider dir={dir}>{children}</Direction.Provider>;
}
