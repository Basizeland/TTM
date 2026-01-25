import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header, Dashboard, OwnerManager, FishManager, FishDatabase, Statistics } from './components';

type Tab = 'dashboard' | 'owners' | 'fish' | 'database' | 'stats';

function AppContent() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const { isLoading, isSyncing, lastSyncError, refresh } = useApp();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Sync Status Bar */}
      {(isSyncing || lastSyncError) && (
        <div className={`px-4 py-2 text-sm flex items-center justify-center gap-2 ${
          lastSyncError ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
        }`}>
          {isSyncing && !lastSyncError && (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              <span>Syncing...</span>
            </>
          )}
          {lastSyncError && (
            <>
              <span>Sync error: {lastSyncError}</span>
              <button
                onClick={refresh}
                className="ml-2 px-2 py-1 bg-red-200 hover:bg-red-300 rounded text-xs"
              >
                Retry
              </button>
            </>
          )}
        </div>
      )}

      <main>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'owners' && <OwnerManager />}
        {activeTab === 'fish' && <FishManager />}
        {activeTab === 'database' && <FishDatabase />}
        {activeTab === 'stats' && <Statistics />}
      </main>
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
