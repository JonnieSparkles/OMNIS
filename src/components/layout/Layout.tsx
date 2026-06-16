import * as React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { Toaster } from 'react-hot-toast';
import { motion } from 'framer-motion';
import { useData } from '../../contexts/DataContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { useOffline } from '../../contexts/OfflineContext';

const Layout: React.FC = () => {
  const { loading: dataLoading, syncStatus } = useData();
  const { isLoading: registrationsLoading } = useNotifications();
  const { isOnline } = useOffline();
  const activityActive = dataLoading || registrationsLoading || syncStatus.isSyncing;
  const activityTitle = syncStatus.isSyncing
    ? syncStatus.message
    : dataLoading
    ? 'Loading ARNS data...'
    : registrationsLoading
      ? 'Refreshing ARNS data...'
      : '';

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-gradient-to-br from-gray-50 to-gray-100 text-gray-900 dark:from-dark-300 dark:to-dark-400 dark:text-dark-500 relative">
      {!isOnline && (
        <div className="bg-red-500 text-white text-center py-2">
          You are offline — displaying cached data.
        </div>
      )}
      {/* Background decorative elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-50%] left-[-10%] w-[70%] h-[70%] rounded-full bg-primary-200/10 dark:bg-accent-blue/5 blur-3xl" />
        <div className="absolute bottom-[-30%] right-[-10%] w-[60%] h-[60%] rounded-full bg-secondary-200/10 dark:bg-accent-lavender/5 blur-3xl" />
      </div>
      
      <Header />
      
      <main id="main-content" className="flex-1 container mx-auto px-4 sm:px-6 py-8 relative z-10 mt-16">
        <div className="rounded-xl bg-white/70 dark:bg-dark-100/40 backdrop-blur-sm shadow-glass p-4 sm:p-6 border border-white/20 dark:border-white/5">
          <Outlet />
        </div>
      </main>
      
      <Footer />
      
      <Toaster 
        position="top-right" 
        toastOptions={{
          style: {
            background: 'rgba(255, 255, 255, 0.9)',
            color: '#1E1E2E',
            borderRadius: '12px',
            padding: '16px',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
          },
          className: 'dark:bg-dark-100/90 dark:text-dark-500 dark:border-white/10',
          success: {
            iconTheme: {
              primary: '#94E2D5',
              secondary: '#1E1E2E',
            },
          },
          error: {
            iconTheme: {
              primary: '#F38BA8',
              secondary: '#1E1E2E',
            },
          },
        }}
      />
      {activityActive && (
        <div className="fixed bottom-4 right-6 z-50">
          <motion.div
            className="flex max-w-[calc(100vw-3rem)] items-center gap-2 rounded-full border border-amber-200/80 bg-white/95 px-3 py-2 text-xs font-medium text-gray-700 shadow-lg backdrop-blur-md dark:border-amber-500/30 dark:bg-dark-100/95 dark:text-dark-500"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            title={activityTitle}
            aria-label={activityTitle}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
            <span className="truncate">{activityTitle}</span>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Layout;
