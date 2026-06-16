// src/contexts/DataContext.tsx
import { createContext, useContext, useState, useEffect, useRef, FC, ReactNode } from 'react';
import type { ArNSRecord } from '../types';
import { getAllArnsFromDB } from '../services/arnsService';
import { initializeDB } from '../services/initService';
interface DataContextValue {
  records: ArNSRecord[];
  loading: boolean;
  error: string | null;
  refresh: (options?: { showLoading?: boolean }) => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

interface DataProviderProps {
  children: ReactNode;
}

export const DataProvider: FC<DataProviderProps> = ({ children }: DataProviderProps) => {
  const [records, setRecords] = useState<ArNSRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prevRecordsRef = useRef<ArNSRecord[]>([]);
  const fetchingRef = useRef(false);

  const refresh = async ({ showLoading = false }: { showLoading?: boolean } = {}) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
      if (!navigator.onLine) { setLoading(false); fetchingRef.current = false; return; }
    if (showLoading) setLoading(true);
    setError(null);
    try {
      await initializeDB();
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
    } catch (e: any) {
      const message = e?.message || String(e);
      console.warn('Network refresh failed:', e);
      if (prevRecordsRef.current.length === 0) {
        setError(message);
      }
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  };

  useEffect(() => {
    // Setup focus listener for background refresh
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);

    // 1) Immediate load from IndexedDB
    (async () => {
      let dbRecs: ArNSRecord[] = [];
      try {
        dbRecs = await getAllArnsFromDB();
        setRecords(dbRecs);
            prevRecordsRef.current = dbRecs;
        // if we have cached data, hide loader immediately
        if (dbRecs.length > 0) {
          setLoading(false);
        }
      } catch (e: any) {
        setError(e.message || String(e));
        // hide loader on DB error so network fetch shows next
        setLoading(false);
      }
      // Background network refresh, show loader if no cache
      await refresh({ showLoading: dbRecs.length === 0 });
    })();

    // Periodic background refresh
    const intervalId = setInterval(() => refresh(), 5 * 60 * 1000);

    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(intervalId);
    };
  }, []);


  return (
    <DataContext.Provider value={{ records, loading, error, refresh }}>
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
