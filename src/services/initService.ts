import { clearRecords, saveRecords } from '../utils/db';
import { fetchAllRecords } from './dataService';
import type { ArNSFetchProgress } from './arnsSdkService';

let inFlightInitialize: Promise<void> | null = null;
const progressListeners = new Set<(progress: ArNSFetchProgress) => void>();

async function emitProgress(progress: ArNSFetchProgress) {
  if (progress.items.length > 0) {
    await saveRecords(progress.items);
  }
  progressListeners.forEach(listener => listener(progress));
}

/**
 * Initialize IndexedDB from the Solana-native ar.io SDK.
 */
export async function initializeDB(onProgress?: (progress: ArNSFetchProgress) => void): Promise<void> {
  if (onProgress) progressListeners.add(onProgress);

  if (!inFlightInitialize) {
    inFlightInitialize = (async () => {
      console.log('Initializing IndexedDB from Solana ArNS records...');
      const records = await fetchAllRecords(emitProgress);
      await clearRecords();
      await saveRecords(records);
      console.log('IndexedDB updated with Solana ArNS records');
    })().finally(() => {
      inFlightInitialize = null;
      progressListeners.clear();
    });
  }

  return inFlightInitialize.finally(() => {
    if (onProgress) progressListeners.delete(onProgress);
  });
}
