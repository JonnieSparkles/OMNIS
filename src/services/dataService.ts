import type { ArNSRecord } from '../types';
import { getAllArNSRecords } from './arnsSdkService';

let inFlightFetch: Promise<ArNSRecord[]> | null = null;

/**
 * Fetch all ArNS records from the Solana-native AR.IO SDK.
 */
export async function fetchAllRecords(): Promise<ArNSRecord[]> {
  if (!inFlightFetch) {
    inFlightFetch = getAllArNSRecords()
      .then(records => {
        console.log(`fetchAllRecords: total records = ${records.length}`);
        return records;
      })
      .finally(() => {
        inFlightFetch = null;
      });
  }

  return inFlightFetch;
}
