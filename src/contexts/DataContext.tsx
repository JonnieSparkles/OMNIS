// src/contexts/DataContext.tsx
import { createContext, useContext, useState, useEffect, useRef, FC, ReactNode } from 'react';
import type { ArNSRecord } from '../types';
import { getAllArnsFromDB } from '../services/arnsService';
import { initializeDB } from '../services/initService';
import { enrichRecordsWithOwners, type ArNSFetchProgress } from '../services/arnsSdkService';
import { saveRecordsSmart } from '../utils/db';
import toast from 'react-hot-toast';

export interface SyncStatus {
  isSyncing: boolean;
  loaded: number;
  total?: number;
  message: string;
  startedAt?: number;
  lastSyncedAt?: number;
}

interface DataContextValue {
  records: ArNSRecord[];
  loading: boolean;
  error: string | null;
  syncStatus: SyncStatus;
  resyncDb: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

let hasStartedInitialNetworkSync = false;

interface DataProviderProps {
  children: ReactNode;
}

export const DataProvider: FC<DataProviderProps> = ({ children }: DataProviderProps) => {
  const [records, setRecords] = useState<ArNSRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isSyncing: false,
    loaded: 0,
    message: 'Local index idle',
  });
  const prevRecordsRef = useRef<ArNSRecord[]>([]);
  const fetchingRef = useRef(false);
  const lastSyncedAtRef = useRef<number | undefined>();
  const ownerEnrichmentRef = useRef<Promise<void> | null>(null);

  const startOwnerEnrichment = (recs: ArNSRecord[]) => {
    if (recs.every(record => record.owner)) return;

    ownerEnrichmentRef.current = enrichRecordsWithOwners(recs, async updated => {
      await saveRecordsSmart(updated);
      setRecords(prev => {
        const byName = new Map(prev.map(record => [record.name, record]));
        for (const record of updated) {
          byName.set(record.name, record);
        }
        const merged = Array.from(byName.values());
        prevRecordsRef.current = merged;
        return merged;
      });
    }).catch(err => {
      console.warn('Owner enrichment failed:', err);
    }).finally(() => {
      ownerEnrichmentRef.current = null;
    });
  };

  const formatSyncMessage = (progress: ArNSFetchProgress) => {
    if (progress.total && progress.total > 0) {
      return `Syncing ArNS index: ${progress.loaded.toLocaleString()} of ${progress.total.toLocaleString()} records`;
    }
    return `Syncing ArNS index: ${progress.loaded.toLocaleString()} records loaded`;
  };

  const refresh = async ({ showLoading = false }: { showLoading?: boolean } = {}): Promise<boolean> => {
    if (fetchingRef.current) return false;
    fetchingRef.current = true;
    if (!navigator.onLine) {
      setLoading(false);
      setSyncStatus(current => ({
        ...current,
        isSyncing: false,
        message: 'Offline - using cached ArNS index',
      }));
      fetchingRef.current = false;
      return false;
    }
    if (showLoading) setLoading(true);
    setError(null);
    setSyncStatus(current => ({
      ...current,
      isSyncing: true,
      loaded: prevRecordsRef.current.length,
      message: prevRecordsRef.current.length > 0
        ? `Refreshing ArNS index with ${prevRecordsRef.current.length.toLocaleString()} cached records available`
        : 'Fetching ArNS registry from Solana (this can take a minute)',
      startedAt: Date.now(),
    }));
    try {
      await initializeDB(progress => {
        setSyncStatus(current => ({
          ...current,
          isSyncing: true,
          loaded: progress.loaded,
          total: progress.total,
          message: formatSyncMessage(progress),
        }));
        if (progress.items.length > 0) {
          setRecords(prev => {
            const byName = new Map(prev.map(record => [record.name, record]));
            for (const record of progress.items) {
              byName.set(record.name, record);
            }
            const merged = Array.from(byName.values());
            prevRecordsRef.current = merged;
            return merged;
          });
        }
      });
      const recs = await getAllArnsFromDB();
      const oldRecs = prevRecordsRef.current;
      // Only update state if records have changed
      const unchanged = oldRecs.length > 0
        && recs.length === oldRecs.length
        && recs.every((r, i) => r.name === oldRecs[i].name && r.startTimestamp === oldRecs[i].startTimestamp);
      if (!unchanged) {
        setRecords(recs);
        prevRecordsRef.current = recs;
      }
      const syncedAt = Date.now();
      lastSyncedAtRef.current = syncedAt;
      setSyncStatus(current => ({
        ...current,
        isSyncing: false,
        loaded: recs.length,
        total: recs.length,
        lastSyncedAt: syncedAt,
        message: `ArNS index synced: ${recs.length.toLocaleString()} records`,
      }));
      startOwnerEnrichment(recs);
      return true;
    } catch (e: any) {
      const message = e?.message || String(e);
      console.warn('Network refresh failed:', e);
      setSyncStatus(current => ({
        ...current,
        isSyncing: false,
        message: prevRecordsRef.current.length > 0
          ? `Sync failed - using ${prevRecordsRef.current.length.toLocaleString()} cached records`
          : 'Sync failed - no cached ArNS records available',
      }));
      if (prevRecordsRef.current.length === 0) {
        setError(message);
      }
      return false;
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  };

  const resyncDb = async () => {
    const success = await refresh({ showLoading: false });
    if (success) {
      toast.success('Local ArNS index resynced');
    } else if (navigator.onLine) {
      toast.error('Failed to resync local index');
    }
  };

  useEffect(() => {
    // Load cached index once on mount. Network sync only when the local DB is empty.
    (async () => {
      let dbRecs: ArNSRecord[] = [];
      try {
        dbRecs = await getAllArnsFromDB();
        setRecords(dbRecs);
        prevRecordsRef.current = dbRecs;
        setSyncStatus(current => ({
          ...current,
          loaded: dbRecs.length,
          message: dbRecs.length > 0
            ? `Loaded ${dbRecs.length.toLocaleString()} cached ArNS records`
            : 'No cached ArNS records loaded yet',
          lastSyncedAt: lastSyncedAtRef.current,
        }));
        if (dbRecs.length > 0) {
          setLoading(false);
          startOwnerEnrichment(dbRecs);
        }
      } catch (e: any) {
        setError(e.message || String(e));
        setLoading(false);
      }

      if (dbRecs.length === 0 && !hasStartedInitialNetworkSync) {
        hasStartedInitialNetworkSync = true;
        await refresh({ showLoading: true });
      }
    })();
  }, []);


  return (
    <DataContext.Provider value={{ records, loading, error, syncStatus, resyncDb }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = (): DataContextValue => {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useData must be used within DataProvider');
  }
  return ctx;
};
