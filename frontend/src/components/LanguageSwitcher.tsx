import { useTranslation } from 'react-i18next';
import { ChevronDown, Languages } from 'lucide-react';
import { LANGUAGES, languageInfo } from '@/i18n/languages';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

/**
 * Interface language picker (Français / English / العربية).
 * The choice is stored in localStorage by i18next and applied without reloading; Arabic switches the page to RTL.
 * {@code compact}: icon + language code only (narrow headers).
 */
export function LanguageSwitcher({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { t, i18n } = useTranslation();
  const current = languageInfo(i18n.resolvedLanguage);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={cn('gap-1.5 px-2.5', className)} aria-label={`${t('language.choose')} (${current.label})`}>
          <Languages className="size-4" aria-hidden />
          <span className={cn(compact && 'uppercase')}>{compact ? current.code : current.label}</span>
          <ChevronDown className="size-3.5 opacity-60" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('language.label')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={current.code} onValueChange={(code) => void i18n.changeLanguage(code)}>
          {LANGUAGES.map((l) => (
            <DropdownMenuRadioItem key={l.code} value={l.code} lang={l.code} dir={l.dir}>
              {l.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
