import { isHttpsUrl } from './acpRegistrySchema';

export class AcpDownloadSourceError extends Error {}

// Follow release-asset redirects without ever making a non-HTTPS request.
export async function fetchAcpHttps(
  fetcher: typeof fetch,
  source: string,
  init: RequestInit,
) {
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!isHttpsUrl(source))
      throw new AcpDownloadSourceError('ACP 下载仅支持 HTTPS。');
    const response = await fetcher(source, { ...init, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get('location');
    await response.body?.cancel();
    if (!location) break;
    source = new URL(location, source).href;
  }
  throw new AcpDownloadSourceError('ACP 下载重定向无效。');
}
