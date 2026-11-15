import { BrowserRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { AppRoutes } from '@/routes/AppRoutes';
import { ScrollToTop } from '@/components/ScrollToTop';
import { httpStatus } from '@/services/api';
import { I18nRoot } from '@/i18n/I18nRoot';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Do not retry client errors (401/403/404…)
      retry: (count, error) => {
        const status = httpStatus(error);
        return (status === undefined || status >= 500) && count < 2;
      },
    },
  },
});

export default function App() {
  // Re-renders the whole tree when the language changes, so labels from utils/format update too (no reload).
  useTranslation();
  return (
    <I18nRoot>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
    </I18nRoot>
  );
}
