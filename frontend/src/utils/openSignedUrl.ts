import type { AccessUrl } from '@/types';

/**
 * Opens a short-lived file link in a new tab. The tab is opened synchronously during the click (so popup blockers
 * allow it), then pointed at the URL once the API has signed it.
 */
export function openSignedUrl(fetchUrl: () => Promise<AccessUrl>, onError: (e: unknown) => void): Promise<void> {
  const tab = window.open('about:blank', '_blank');
  return fetchUrl()
    .then((a) => {
      if (tab) tab.location.href = a.url;
      else window.location.href = a.url;
    })
    .catch((e) => {
      tab?.close();
      onError(e);
    });
}
