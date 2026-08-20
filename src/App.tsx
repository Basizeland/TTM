import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header, Dashboard, OwnerManager, FishManager, FishDatabase, Statistics } from './components';
import { LoginScreen } from './components/LoginScreen';
import { UserManager } from './components/UserManager';

type Tab = 'dashboard' | 'owners' | 'fish' | 'database' | 'stats' | 'users';

function AppContent() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const { isLoading, isSyncing, lastSyncError, refresh, loadStatus, user, login, logout } = useApp();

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

  if (loadStatus === 'failed') {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow p-6 max-w-md text-center">
          <h1 className="text-xl font-bold text-red-700 mb-2">Data could not be loaded</h1>
          <p className="text-gray-600 mb-4">The tracker is read-only until a valid server snapshot loads. No empty data will be saved.</p>
          {lastSyncError && <p role="alert" className="text-sm text-red-600 mb-4">{lastSyncError}</p>}
          <button onClick={refresh} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Retry loading</button>
        </div>
      </main>
    );
  }

  if (loadStatus === 'unauthenticated' || !user) {
    return <LoginScreen login={login} />;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <Header activeTab={activeTab} onTabChange={setActiveTab} showUsers={user.role === 'admin'} />
      <div className="bg-slate-800 text-white px-4 py-1.5 text-xs flex items-center justify-end gap-3">
        <span>{user.username} · {user.role}</span>
        <button onClick={logout} className="underline hover:no-underline">Sign out</button>
      </div>

      {user.role === 'viewer' && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-800 px-4 py-2 text-sm text-center">
          Read-only account: operational changes are disabled.
        </div>
      )}

      {/* Sync Status Bar */}
      {(isSyncing || lastSyncError) && (
        <div
          role={lastSyncError ? 'alert' : 'status'}
          aria-live={lastSyncError ? 'assertive' : 'polite'}
          className={`px-4 py-2 text-sm flex items-center justify-center gap-2 ${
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
        {activeTab === 'users' && user.role === 'admin' && <UserManager />}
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
