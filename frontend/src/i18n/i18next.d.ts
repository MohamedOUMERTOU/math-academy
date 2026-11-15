import 'i18next';
import type { defaultNS, resources } from './resources';

/** Typed keys: t('…') only accepts keys that exist in the French files. */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS;
    resources: (typeof resources)['fr'];
    returnNull: false;
  }
}
