import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-[65] flex items-center gap-2 rounded-lg bg-[#282828] px-3 py-2 text-xs font-medium text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-[#DC2626] animate-pulse" />
      <span>Offline Mode — Showing cached UGASHOPA data.</span>
    </div>
  );
};
