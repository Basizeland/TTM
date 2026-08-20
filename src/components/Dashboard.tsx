import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SessionCard } from './SessionCard';
import { NewSessionModal } from './NewSessionModal';
import { getNextTransfer, getTimeUntilTransfer } from '../utils/ttm';
import { useNow } from '../hooks/useNow';

export function Dashboard() {
  const { state } = useApp();
  const [showNewSession, setShowNewSession] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const now = useNow();

  const activeSessions = state.sessions.filter((s) => s.status === 'active');
  const completedSessions = state.sessions.filter((s) => s.status === 'completed');

  const filteredSessions = state.sessions.filter((s) => {
    if (filter === 'all') return true;
    return s.status === filter;
  });

  // Find urgent transfers (within 6 hours or overdue)
  const urgentTransfers = activeSessions
    .map((session) => {
      const nextTransfer = getNextTransfer(session);
      if (!nextTransfer) return null;
      const time = getTimeUntilTransfer(nextTransfer, now);
      if (time.isOverdue || time.hours < 6) {
        return { session, transfer: nextTransfer, time };
      }
      return null;
    })
    .filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">Active Sessions</div>
          <div className="text-3xl font-bold text-blue-600">{activeSessions.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">Completed</div>
          <div className="text-3xl font-bold text-green-600">{completedSessions.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">Total Fish</div>
          <div className="text-3xl font-bold text-purple-600">{state.fish.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">Owners</div>
          <div className="text-3xl font-bold text-orange-600">{state.owners.length}</div>
        </div>
      </div>

      {/* Urgent Alerts */}
      {urgentTransfers.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-red-800 flex items-center gap-2 mb-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            Urgent Transfers
          </h3>
          <div className="space-y-2">
            {urgentTransfers.map((item) => {
              if (!item) return null;
              const { session, time } = item;
              return (
                <div
                  key={session.id}
                  className={`px-3 py-2 rounded ${
                    time.isOverdue ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                  }`}
                >
                  <span className="font-medium">{session.name}:</span>{' '}
                  {time.isOverdue
                    ? `OVERDUE by ${time.hours}h ${time.minutes}m`
                    : `Transfer due in ${time.hours}h ${time.minutes}m`}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions & Filters */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg font-medium ${
              filter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            All ({state.sessions.length})
          </button>
          <button
            onClick={() => setFilter('active')}
            className={`px-4 py-2 rounded-lg font-medium ${
              filter === 'active'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Active ({activeSessions.length})
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`px-4 py-2 rounded-lg font-medium ${
              filter === 'completed'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Completed ({completedSessions.length})
          </button>
        </div>
        <button
          onClick={() => setShowNewSession(true)}
          className="bg-green-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-green-700 flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Session
        </button>
      </div>

      {/* Sessions Grid */}
      {filteredSessions.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <svg
            className="w-16 h-16 mx-auto text-gray-300 mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
          </svg>
          <h3 className="text-lg font-medium text-gray-600 mb-2">No Sessions Found</h3>
          <p className="text-gray-500 mb-4">
            {filter === 'all'
              ? 'Create your first quarantine session to get started.'
              : `No ${filter} sessions.`}
          </p>
          {filter === 'all' && (
            <button
              onClick={() => setShowNewSession(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700"
            >
              Create First Session
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredSessions.map((session) => (
            <SessionCard key={session.id} session={session} />
          ))}
        </div>
      )}

      {showNewSession && (
        <NewSessionModal onClose={() => setShowNewSession(false)} />
      )}
    </div>
  );
}
