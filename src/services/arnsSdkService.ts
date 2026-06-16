import type { ArNSRecord } from '../types';
import { ario, getAnt } from './arioClient';

type SdkArNSRecord = {
  name: string;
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

const ownerCache = new Map<string, string>();

function getExpiresAt(record: SdkArNSRecord): number | null {
  if (record.type === 'lease' && record.endTimestamp && record.endTimestamp > 0) {
    return record.endTimestamp;
  }

  return null;
}

export function mapSdkArNSRecord(record: SdkArNSRecord, owner = ''): ArNSRecord {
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
    const ant = await getAnt(processId);
    const owner = await ant.getOwner();
    ownerCache.set(processId, owner);
    return owner;
  } catch (error) {
    console.warn(`Failed to resolve ANT owner for ${processId}:`, error);
    ownerCache.set(processId, '');
    return '';
  }
}

async function mapRecordsWithOwners(records: SdkArNSRecord[]): Promise<ArNSRecord[]> {
  return Promise.all(
    records.map(async record => mapSdkArNSRecord(record, await resolveOwner(record.processId)))
  );
}

export async function getArNSRecords({
  cursor,
  limit = 100,
  sortBy = 'startTimestamp',
  sortOrder = 'desc',
}: GetArNSRecordsParams = {}): Promise<ArNSRecordsPage> {
  const page = await ario.getArNSRecords({
    cursor,
    limit,
    sortBy,
    sortOrder,
  });

  return {
    items: await mapRecordsWithOwners(page.items as SdkArNSRecord[]),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
    totalItems: page.totalItems,
  };
}

export async function getArNSRecord(name: string): Promise<ArNSRecord | null> {
  try {
    const record = (await ario.getArNSRecord({ name })) as SdkArNSRecord;
    return mapSdkArNSRecord(record, await resolveOwner(record.processId));
  } catch (error) {
    console.warn(`Failed to fetch ArNS record ${name}:`, error);
    return null;
  }
}

export async function getAllArNSRecords(pageSize = 100): Promise<ArNSRecord[]> {
  const records: ArNSRecord[] = [];
  let cursor: string | undefined;
  let hasMore = true;

  while (hasMore) {
    const page = await getArNSRecords({ cursor, limit: pageSize });
    records.push(...page.items);
    cursor = page.nextCursor;
    hasMore = page.hasMore;
  }

  return records;
}
