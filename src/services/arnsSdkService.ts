import type { ArNSRecord } from '../types';
import { arioClients, getAntClients } from './arioClient';
import { SOLANA_RPC_URLS } from '../config';
import { isSolanaError, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR } from '@solana/errors';

type AntClient = Awaited<ReturnType<typeof getAntClients>[number]>;

type SdkArNSRecord = {
  name: string;
  owner?: string;
  processId?: string;
  purchasePrice?: string | number;
  startTimestamp?: number;
  endTimestamp?: number;
  type?: string;
  undernameLimit?: number;
  undernames?: number;
};

export type ArNSRecordsPage = {
  items: ArNSRecord[];
  nextCursor?: string;
  hasMore: boolean;
  totalItems?: number;
};

export type GetArNSRecordsParams = {
  cursor?: string;
  limit?: number;
  sortBy?: 'name' | 'type' | 'startTimestamp' | 'processId' | 'undernameLimit' | 'purchasePrice' | 'endTimestamp';
  sortOrder?: 'asc' | 'desc';
};

export type ArNSFetchProgress = {
  loaded: number;
  total?: number;
  pageItems: number;
  items: ArNSRecord[];
  hasMore: boolean;
};

const ownerCache = new Map<string, string>();
const endpointCooldownUntil = new Map<string, number>();
const RPC_COOLDOWN_MS = 5 * 60 * 1000;

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isRetryableRpcError(error: unknown): boolean {
  // @solana/kit throws SolanaError(8100002) for HTTP transport errors; message is empty.
  if (isSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)) {
    const { statusCode } = error.context;
    return statusCode === 403 || statusCode === 429 || statusCode >= 500;
  }
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('HTTP error (403)') ||
    message.includes('HTTP error (429)') ||
    message.includes('Too Many Requests') ||
    message.includes('rate limit') ||
    message.includes('fetch failed') ||
    /HTTP error \(5\d\d\)/.test(message)
  );
}

function solanaRpcErrorMessage(error: unknown): string {
  if (isSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)) {
    const { statusCode } = error.context;
    if (statusCode === 403 || statusCode === 429) {
      return `Solana RPC endpoints are rate limiting or rejecting ArNS account scans (HTTP ${statusCode}). Tried: ${SOLANA_RPC_URLS.join(', ')}. Set VITE_SOLANA_RPC_URLS to comma-separated RPC endpoints that allow getProgramAccounts.`;
    }
    return `Solana RPC transport error (HTTP ${statusCode}). Tried: ${SOLANA_RPC_URLS.join(', ')}`;
  }
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('HTTP error (403)') || message.includes('HTTP error (429)')) {
    return `Solana RPC endpoints are rate limiting or rejecting ArNS account scans. Tried: ${SOLANA_RPC_URLS.join(', ')}. Set VITE_SOLANA_RPC_URLS to comma-separated RPC endpoints that allow getProgramAccounts.`;
  }
  return message;
}

async function withRpcFallback<T>(
  label: string,
  operation: (client: typeof arioClients[number], endpoint: string) => Promise<T>,
  maxRounds = 3
): Promise<T> {
  let lastError: unknown;

  for (let round = 1; round <= maxRounds; round++) {
    for (let i = 0; i < arioClients.length; i++) {
      const endpoint = SOLANA_RPC_URLS[i] ?? `RPC #${i + 1}`;
      const cooldownUntil = endpointCooldownUntil.get(endpoint) ?? 0;
      if (cooldownUntil > Date.now()) {
        continue;
      }

      try {
        const result = await operation(arioClients[i], endpoint);
        if (i > 0 || round > 1) {
          console.info(`${label} succeeded on ${endpoint}`);
        }
        return result;
      } catch (error) {
        lastError = error;
        if (!isRetryableRpcError(error)) throw error;
        endpointCooldownUntil.set(endpoint, Date.now() + RPC_COOLDOWN_MS);
        console.warn(`${label} failed on ${endpoint}`, error);
      }
    }

    if (round < maxRounds) {
      const delay = Math.min(1500 * 2 ** (round - 1), 12000);
      console.warn(`${label} failed on all RPC endpoints; retrying in ${delay}ms`);
      await sleep(delay);
    }
  }

  if (lastError === undefined) {
    throw new Error(`All Solana RPC endpoints are on cooldown. Tried: ${SOLANA_RPC_URLS.join(', ')}`);
  }
  throw new Error(solanaRpcErrorMessage(lastError));
}

async function withAntFallback<T>(
  label: string,
  processId: string,
  operation: (client: AntClient, endpoint: string) => Promise<T>,
  maxRounds = 2
): Promise<T> {
  let lastError: unknown;

  for (let round = 1; round <= maxRounds; round++) {
    const clients = getAntClients(processId);
    for (let i = 0; i < clients.length; i++) {
      const endpoint = SOLANA_RPC_URLS[i] ?? `RPC #${i + 1}`;
      const cooldownUntil = endpointCooldownUntil.get(endpoint) ?? 0;
      if (cooldownUntil > Date.now()) {
        continue;
      }

      try {
        const result = await operation(await clients[i], endpoint);
        if (i > 0 || round > 1) {
          console.info(`${label} succeeded on ${endpoint}`);
        }
        return result;
      } catch (error) {
        lastError = error;
        if (!isRetryableRpcError(error)) throw error;
        endpointCooldownUntil.set(endpoint, Date.now() + RPC_COOLDOWN_MS);
        console.warn(`${label} failed on ${endpoint}`, error);
      }
    }

    if (round < maxRounds) {
      const delay = Math.min(1500 * 2 ** (round - 1), 6000);
      console.warn(`${label} failed on all RPC endpoints; retrying in ${delay}ms`);
      await sleep(delay);
    }
  }

  if (lastError === undefined) {
    throw new Error(`All Solana RPC endpoints are on cooldown. Tried: ${SOLANA_RPC_URLS.join(', ')}`);
  }
  throw new Error(solanaRpcErrorMessage(lastError));
}

function getExpiresAt(record: SdkArNSRecord): number | null {
  if (record.type === 'lease' && record.endTimestamp && record.endTimestamp > 0) {
    return record.endTimestamp;
  }

  return null;
}

export function mapSdkArNSRecord(record: SdkArNSRecord, owner = record.owner ?? ''): ArNSRecord {
  return {
    id: record.name,
    name: record.name,
    owner,
    processId: record.processId ?? '',
    contractTxId: record.processId ?? '',
    purchasePrice: record.purchasePrice,
    startTimestamp: record.startTimestamp,
    registeredAt: record.startTimestamp,
    type: record.type,
    undernames: record.undernameLimit ?? record.undernames,
    expiresAt: getExpiresAt(record),
    price: record.purchasePrice?.toString() ?? '',
  };
}

async function resolveOwner(processId?: string): Promise<string> {
  if (!processId) return '';

  const cached = ownerCache.get(processId);
  if (cached !== undefined) return cached;

  try {
    const owner = await withAntFallback(`Resolve ANT owner ${processId}`, processId, ant =>
      ant.getOwner()
    );
    const ownerAddress = owner ? String(owner) : '';
    if (ownerAddress) {
      ownerCache.set(processId, ownerAddress);
    }
    return ownerAddress;
  } catch (error) {
    console.warn(`Failed to resolve ANT owner for ${processId}:`, error);
    return '';
  }
}

export async function resolveAntOwner(processId?: string): Promise<string> {
  return resolveOwner(processId);
}

export async function getArNSRecords({
  cursor,
  limit = 100,
  sortBy = 'startTimestamp',
  sortOrder = 'desc',
}: GetArNSRecordsParams = {}): Promise<ArNSRecordsPage> {
  const page = await withRpcFallback<any>('Fetch ArNS records', client =>
    client.getArNSRecords({
      cursor,
      limit,
      sortBy,
      sortOrder,
    })
  );

  return {
    items: (page.items as SdkArNSRecord[]).map(record => mapSdkArNSRecord(record)),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
    totalItems: page.totalItems,
  };
}

export async function getArNSRecord(name: string): Promise<ArNSRecord | null> {
  try {
    const record = (await withRpcFallback<any>(`Fetch ArNS record ${name}`, client =>
      client.getArNSRecord({ name })
    )) as Partial<SdkArNSRecord>;
    const sdkRecord = { ...record, name } as SdkArNSRecord;
    return mapSdkArNSRecord(
      sdkRecord,
      sdkRecord.owner || await resolveOwner(sdkRecord.processId)
    );
  } catch (error) {
    console.warn(`Failed to fetch ArNS record ${name}:`, error);
    return null;
  }
}

export async function getAllArNSRecords(
  pageSize = 100,
  onProgress?: (progress: ArNSFetchProgress) => void | Promise<void>
): Promise<ArNSRecord[]> {
  // The SDK scans every ArNS account on each getArNSRecords() call and only
  // paginates in memory afterward. Looping cursors repeats that expensive RPC
  // work and quickly hits provider rate limits (often appearing "stuck" ~300 in).
  const fullPage = await getArNSRecords({ limit: Number.MAX_SAFE_INTEGER });
  const allItems = fullPage.items;
  const total = fullPage.totalItems ?? allItems.length;
  const records: ArNSRecord[] = [];

  if (allItems.length === 0) {
    await onProgress?.({
      loaded: 0,
      total: 0,
      pageItems: 0,
      items: [],
      hasMore: false,
    });
    return records;
  }

  for (let start = 0; start < allItems.length; start += pageSize) {
    const chunk = allItems.slice(start, start + pageSize);
    records.push(...chunk);
    await onProgress?.({
      loaded: records.length,
      total,
      pageItems: chunk.length,
      items: chunk,
      hasMore: start + pageSize < allItems.length,
    });
  }

  return records;
}
