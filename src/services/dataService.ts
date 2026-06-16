import type { ArNSRecord } from '../types';
import { getAllArNSRecords } from './arnsSdkService';

/**
 * Fetch all ArNS records from the Solana-native AR.IO SDK.
 */
export async function fetchAllRecords(): Promise<ArNSRecord[]> {
  const records = await getAllArNSRecords();
  console.log(`fetchAllRecords: total records = ${records.length}`);
  return records;
}
