import type { ArNSRecord } from '../types';
import type { ArNSFetchProgress } from './arnsSdkService';
import { getAllArNSRecords } from './arnsSdkService';

let inFlightFetch: Promise<ArNSRecord[]> | null = null;
const progressListeners = new Set<(progress: ArNSFetchProgress) => void>();

async function emitProgress(progress: ArNSFetchProgress) {
  await Promise.all([...progressListeners].map(listener => listener(progress)));
}

/**
 * Fetch all ArNS records from the Solana-native AR.IO SDK.
 */
export async function fetchAllRecords(onProgress?: (progress: ArNSFetchProgress) => void | Promise<void>): Promise<ArNSRecord[]> {
  if (onProgress) progressListeners.add(onProgress);

  if (!inFlightFetch) {
    inFlightFetch = getAllArNSRecords(100, emitProgress)
      .then(records => {
        console.log(`fetchAllRecords: total records = ${records.length}`);
        return records;
      })
      .finally(() => {
        inFlightFetch = null;
        progressListeners.clear();
      });
  }

  return inFlightFetch.finally(() => {
    if (onProgress) progressListeners.delete(onProgress);
  });
}
