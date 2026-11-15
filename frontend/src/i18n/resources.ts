import frCommon from './locales/fr/common.json';
import frPublic from './locales/fr/public.json';
import frAccount from './locales/fr/account.json';
import frStudent from './locales/fr/student.json';
import frTeacher from './locales/fr/teacher.json';
import frAdmin from './locales/fr/admin.json';
import enCommon from './locales/en/common.json';
import enPublic from './locales/en/public.json';
import enAccount from './locales/en/account.json';
import enStudent from './locales/en/student.json';
import enTeacher from './locales/en/teacher.json';
import enAdmin from './locales/en/admin.json';
import arCommon from './locales/ar/common.json';
import arPublic from './locales/ar/public.json';
import arAccount from './locales/ar/account.json';
import arStudent from './locales/ar/student.json';
import arTeacher from './locales/ar/teacher.json';
import arAdmin from './locales/ar/admin.json';

/**
 * One namespace per area of the app:
 * - common: buttons, labels, messages, validation, navigation, layouts, enums, shared components
 * - public: public site (home, levels, catalog, programme page, contact…)
 * - account: profile, notifications
 * - student / teacher / admin: the three spaces
 * French is the reference: TypeScript checks keys against it, a unit test checks EN and AR have the same keys.
 */
export const defaultNS = 'common';
export const namespaces = ['common', 'public', 'account', 'student', 'teacher', 'admin'] as const;

export const resources = {
  fr: { common: frCommon, public: frPublic, account: frAccount, student: frStudent, teacher: frTeacher, admin: frAdmin },
  en: { common: enCommon, public: enPublic, account: enAccount, student: enStudent, teacher: enTeacher, admin: enAdmin },
  ar: { common: arCommon, public: arPublic, account: arAccount, student: arStudent, teacher: arTeacher, admin: arAdmin },
} as const;
