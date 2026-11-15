import '@testing-library/jest-dom/vitest';
import i18n from '@/i18n';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Tests read the French interface (the default language)
void i18n.changeLanguage('fr');

afterEach(() => cleanup());
