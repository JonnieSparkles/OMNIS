import React, { createContext, useContext, useState } from 'react';
import toast from 'react-hot-toast';
import { getLatestRegistrations } from '../services/arnsService';

interface NotificationContextType {
  isLoading: boolean;
  lastRefreshed: Date | null;
  refreshLatestRegistrations: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const refreshLatestRegistrations = async () => {
    if (isLoading) return;

    try {
      setIsLoading(true);
      await getLatestRegistrations(30);
      setLastRefreshed(new Date());
      toast.success('Latest registrations refreshed');
    } catch (err) {
      console.warn('Failed to refresh latest registrations:', err);
      toast.error('Failed to refresh latest registrations');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        isLoading,
        lastRefreshed,
        refreshLatestRegistrations,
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
