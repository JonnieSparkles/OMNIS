import { ario } from './arioClient';

const STATIC_GATEWAYS = [
  'https://arweave.net',
  'https://ar-io.net',
  'https://g8way.io',
  'https://permagate.io',
];

let gatewayCache: string[] | null = null;

function normalizeGatewayUrl(gateway: any): string | null {
  const settings = gateway?.settings;
  const fqdn = settings?.fqdn;
  if (!fqdn) return null;

  const protocol = settings.protocol || 'https';
  const port = settings.port && settings.port !== 443 ? `:${settings.port}` : '';
  return `${protocol}://${fqdn}${port}`;
}

async function getGatewayUrls(): Promise<string[]> {
  if (gatewayCache) return gatewayCache;

  try {
    const page = await ario.getGateways({
      sortBy: 'operatorStake',
      sortOrder: 'desc',
      limit: 10,
    });

    const networkGateways = page.items
      .map(normalizeGatewayUrl)
      .filter((url): url is string => Boolean(url));

    gatewayCache = [...networkGateways, ...STATIC_GATEWAYS];
  } catch (error) {
    console.warn('Failed to load ar.io gateways, using static fallback:', error);
    gatewayCache = STATIC_GATEWAYS;
  }

  return gatewayCache;
}

function isArweaveTransactionId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{43}$/.test(value);
}

function arnsGatewayUrl(name: string): string {
  return `https://${name}.ar.io`;
}

async function getCandidateUrls(url: string): Promise<string[]> {
  if (!url.startsWith('ar://')) return [url];

  const target = url.slice('ar://'.length);
  if (!isArweaveTransactionId(target)) return [arnsGatewayUrl(target)];

  const gateways = await getGatewayUrls();
  return gateways.map(gateway => `${gateway}/${target}`);
}

export async function fetchWithFallback<T>(url: string, maxAttempts = 3): Promise<T> {
  const candidateUrls = (await getCandidateUrls(url)).slice(0, maxAttempts);
  let lastError: unknown;

  for (const candidateUrl of candidateUrls) {
    try {
      const res = await fetch(candidateUrl);
      if (!res.ok) {
        throw new Error(`Gateway request failed: ${res.status} ${res.statusText}`);
      }
      return (await res.json()) as T;
    } catch (error) {
      console.warn(`fetchWithFallback failed for ${candidateUrl}:`, error);
      lastError = error;
    }
  }

  throw lastError;
}

/**
 * Resolve an ar:// URL to an HTTP URL suitable for browser previews.
 */
export async function resolveUrlWithFallback(url: string, maxAttempts = 3): Promise<string> {
  const candidateUrls = (await getCandidateUrls(url)).slice(0, maxAttempts);
  let lastError: unknown;

  for (const candidateUrl of candidateUrls) {
    try {
      const res = await fetch(candidateUrl, { method: 'HEAD' });
      if (res.ok) return candidateUrl;
      throw new Error(`Gateway request failed: ${res.status} ${res.statusText}`);
    } catch (error) {
      lastError = error;
    }
  }

  if (candidateUrls[0]) return candidateUrls[0];
  throw lastError;
}
