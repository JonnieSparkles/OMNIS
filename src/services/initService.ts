import { clearRecords, saveRecords } from '../utils/db';
import { fetchAllRecords } from './dataService';

let inFlightInitialize: Promise<void> | null = null;

/**
 * Initialize IndexedDB from the Solana-native AR.IO SDK.
 */
export async function initializeDB(): Promise<void> {
  if (!inFlightInitialize) {
    inFlightInitialize = (async () => {
      console.log('Initializing IndexedDB from Solana ArNS records...');
      const records = await fetchAllRecords();
      await clearRecords();
      await saveRecords(records);
      console.log('IndexedDB updated with Solana ArNS records');
    })().finally(() => {
      inFlightInitialize = null;
    });
  }

  return inFlightInitialize;
}
