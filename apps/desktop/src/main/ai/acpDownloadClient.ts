import ky from 'ky';
import { isHttpsUrl } from './acpRegistrySchema';

export class AcpDownloadSourceError extends Error {}

const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const maxRedirects = 5;

/** Ky does not expose beforeRedirect; validate each manual redirect before asking it to resend. */
export const acpDownloadClient = ky.create({
  redirect: 'manual',
  timeout: false,
  throwHttpErrors: false,
  // The registry owns its retry/backoff policy. Use Ky's resend budget for redirects only.
  retry: { limit: maxRedirects, shouldRetry: () => false },
  hooks: {
    beforeRequest: [
      ({ request }) => {
        if (!isHttpsUrl(request.url))
          throw new AcpDownloadSourceError('ACP 下载仅支持 HTTPS。');
      },
    ],
    afterResponse: [
      ({ request, response, retryCount }) => {
        if (!redirectStatuses.has(response.status)) return;
        const location = response.headers.get('location');
        if (!location || retryCount >= maxRedirects)
          throw new AcpDownloadSourceError('ACP 下载重定向无效。');
        let target: URL;
        try {
          target = new URL(location, request.url);
        } catch (cause) {
          throw new AcpDownloadSourceError('ACP 下载重定向无效。', { cause });
        }
        if (!isHttpsUrl(target.href))
          throw new AcpDownloadSourceError('ACP 下载仅支持 HTTPS。');
        return ky.retry({
          delay: 0,
          request: new Request(target, {
            redirect: 'manual',
            headers:
              target.origin === new URL(request.url).origin
                ? request.headers
                : undefined,
          }),
        });
      },
    ],
  },
});
