import { useTranslation } from 'react-i18next';

/** Screen-reader text of the close (X) buttons of dialogs and sheets. */
export function CloseLabel() {
  const { t } = useTranslation();
  return <>{t('buttons.close')}</>;
}
