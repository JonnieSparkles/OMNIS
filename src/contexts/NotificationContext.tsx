import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { fetchAndStoreAllArNS, getLatestRegistrations } from '../services/arnsService';

interface NotificationContextType {
  autoRefreshEnabled: boolean;
  isLoading: boolean;
  lastRefreshed: Date | null;
  toggleAutoRefresh: () => void;
  manualRefresh: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(() => {
    const stored = localStorage.getItem('autoRefreshEnabled');
    return stored === null ? true : stored === 'true';
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [latestRegistrationTimestamp, setLatestRegistrationTimestamp] = useState<number>(0);

  const toggleAutoRefresh = () => {
    setAutoRefreshEnabled(prev => {
      localStorage.setItem('autoRefreshEnabled', String(!prev));
      toast.success(`Auto-refresh ${!prev ? 'enabled' : 'disabled'}`);
      return !prev;
    });
  };

  const fetchLatestRegistrations = useCallback(async (isManual: boolean = false) => {
    if (isLoading) return;

    try {
      setIsLoading(true);

      if (isManual) {
        await fetchAndStoreAllArNS();
      }
      const mappedItems = await getLatestRegistrations(30);

      if (mappedItems.length > 0) {
        const currentLatestTimestamp = Math.max(
          ...mappedItems
            .filter(item => item.startTimestamp)
            .map(item => item.startTimestamp || 0)
        );

        if (currentLatestTimestamp > latestRegistrationTimestamp) {
          setLatestRegistrationTimestamp(currentLatestTimestamp);
        }
      }

      if (latestRegistrationTimestamp === 0 && mappedItems.length > 0) {
        const initialLatestTimestamp = Math.max(
          ...mappedItems
            .filter(item => item.startTimestamp)
            .map(item => item.startTimestamp || 0)
        );
        setLatestRegistrationTimestamp(initialLatestTimestamp);
      }

      setLastRefreshed(new Date());

      if (isManual) {
        toast.success('Data refreshed successfully');
      }
    } catch (err) {
      if (isManual) {
        console.error('Error fetching latest registrations:', err);
      } else {
        console.warn('Background registration check failed:', err);
      }
      if (isManual) {
        toast.error('Failed to refresh data');
      }
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, latestRegistrationTimestamp]);

  const manualRefresh = async () => {
    await fetchLatestRegistrations(true);
  };

  useEffect(() => {
    fetchLatestRegistrations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let refreshInterval: ReturnType<typeof setInterval> | null = null;

    if (autoRefreshEnabled) {
      refreshInterval = setInterval(() => {
        console.log('Auto-refreshing data...');
        fetchLatestRegistrations();
      }, 5 * 60 * 1000);
    }

    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
    };
  }, [autoRefreshEnabled, fetchLatestRegistrations]);

  return (
    <NotificationContext.Provider
      value={{
        autoRefreshEnabled,
        isLoading,
        lastRefreshed,
        toggleAutoRefresh,
        manualRefresh,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);

  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }

  return context;
};
