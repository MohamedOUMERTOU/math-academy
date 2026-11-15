import { AlertTriangle } from 'lucide-react';
import { errorMessage } from '@/services/api';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

export function ErrorState({ error, onRetry, title }: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50/60 px-6 py-10 text-center">
      <AlertTriangle className="mb-3 size-7 text-red-500" aria-hidden />
      <h3 className="font-semibold text-red-900">{title ?? t('messages.pageLoadError')}</h3>
      <p className="mt-1 max-w-md text-sm text-red-700">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          {t('buttons.retry')}
        </Button>
      )}
    </div>
  );
}

export function InlineError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
      {message}
    </p>
  );
}
