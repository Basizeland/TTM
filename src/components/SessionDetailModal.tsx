import { useState } from 'react';
import type { TTMSession, Tub } from '../types';
import { useApp } from '../context/AppContext';
import {
  formatDateTime,
  getTransferStatus,
  getTimeUntilTransfer,
} from '../utils/ttm';

interface SessionDetailModalProps {
  session: TTMSession;
  onClose: () => void;
}

export function SessionDetailModal({ session, onClose }: SessionDetailModalProps) {
  const { state, dispatch } = useApp();
  const [activeTab, setActiveTab] = useState<'timeline' | 'tubs' | 'fish'>('timeline');

  const sessionFish = state.fish.filter((f) => session.fishIds.includes(f.id));

  const handleCompleteTransfer = (transferId: string) => {
    dispatch({
      type: 'COMPLETE_TRANSFER',
      payload: { sessionId: session.id, transferId },
    });
  };

  const handleDeleteSession = () => {
    if (confirm('Are you sure you want to delete this session?')) {
      dispatch({ type: 'DELETE_SESSION', payload: session.id });
      onClose();
    }
  };

  const handleAssignFishToTub = (fishId: string, tubId: string) => {
    const updatedTubs = session.tubs.map((tub) => ({
      ...tub,
      fishIds: tub.id === tubId
        ? [...tub.fishIds.filter((id) => id !== fishId), fishId]
        : tub.fishIds.filter((id) => id !== fishId),
    }));

    dispatch({
      type: 'UPDATE_SESSION',
      payload: { ...session, tubs: updatedTubs },
    });
  };

  const getFishTub = (fishId: string): Tub | undefined => {
    return session.tubs.find((t) => t.fishIds.includes(fishId));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className={`px-6 py-4 ${session.status === 'completed' ? 'bg-green-600' : 'bg-blue-600'} text-white`}>
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-semibold">{session.name}</h2>
              <p className="text-sm opacity-90">
                Started: {formatDateTime(session.startDate)}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white p-1"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b flex">
          {(['timeline', 'tubs', 'fish'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 font-medium capitalize ${
                activeTab === tab
                  ? 'border-b-2 border-blue-600 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {activeTab === 'timeline' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">
                    {session.transfers.filter((t) => t.status === 'completed').length}
                  </div>
                  <div className="text-sm text-gray-500">Completed</div>
                </div>
                <div className="text-2xl text-gray-300">/</div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-gray-400">
                    {session.transfers.length}
                  </div>
                  <div className="text-sm text-gray-500">Total</div>
                </div>
              </div>

              {session.transfers.map((transfer, idx) => {
                const status = getTransferStatus(transfer);
                const time = getTimeUntilTransfer(transfer);
                return (
                  <div
                    key={transfer.id}
                    className={`border rounded-lg p-4 ${
                      status === 'completed'
                        ? 'border-green-200 bg-green-50'
                        : status === 'overdue'
                        ? 'border-red-200 bg-red-50'
                        : 'border-gray-200'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-lg">
                            Transfer {idx + 1}
                          </span>
                          {transfer.hydrogenPeroxideBath && (
                            <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded">
                              💧 H2O2 Bath
                            </span>
                          )}
                        </div>
                        <div className="text-gray-600">
                          {formatDateTime(transfer.scheduledDate)}
                        </div>
                        {transfer.completedDate && (
                          <div className="text-green-600 text-sm mt-1">
                            Completed: {formatDateTime(transfer.completedDate)}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        {status === 'completed' ? (
                          <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm">
                            Completed
                          </span>
                        ) : status === 'overdue' ? (
                          <div>
                            <span className="bg-red-500 text-white px-3 py-1 rounded-full text-sm">
                              Overdue
                            </span>
                            <div className="text-red-600 font-bold mt-1">
                              -{time.hours}h {time.minutes}m
                            </div>
                          </div>
                        ) : (
                          <div className="text-gray-600">
                            {time.hours}h {time.minutes}m remaining
                          </div>
                        )}
                      </div>
                    </div>
                    {status !== 'completed' && (
                      <button
                        onClick={() => handleCompleteTransfer(transfer.id)}
                        className="mt-3 w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700"
                      >
                        Mark as Completed
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'tubs' && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {session.tubs.map((tub) => {
                const tubFish = sessionFish.filter((f) =>
                  tub.fishIds.includes(f.id)
                );
                return (
                  <div
                    key={tub.id}
                    className="border rounded-lg p-4 bg-gray-50"
                  >
                    <h4 className="font-semibold text-lg mb-2">{tub.name}</h4>
                    {tubFish.length === 0 ? (
                      <p className="text-gray-400 text-sm">Empty</p>
                    ) : (
                      <div className="space-y-2">
                        {tubFish.map((fish) => {
                          const owner = state.owners.find(
                            (o) => o.id === fish.ownerId
                          );
                          return (
                            <div
                              key={fish.id}
                              className="flex items-center gap-2 text-sm"
                            >
                              <div
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: owner?.color }}
                              />
                              <span>
                                {fish.species}
                                {fish.quantity > 1 && ` x${fish.quantity}`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'fish' && (
            <div className="space-y-3">
              {sessionFish.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No fish assigned to this session.
                </p>
              ) : (
                sessionFish.map((fish) => {
                  const owner = state.owners.find((o) => o.id === fish.ownerId);
                  const currentTub = getFishTub(fish.id);
                  return (
                    <div
                      key={fish.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: owner?.color }}
                        />
                        <div>
                          <div className="font-medium">
                            {fish.species}
                            {fish.quantity > 1 && ` x ${fish.quantity}`}
                          </div>
                          <div className="text-sm text-gray-500">
                            Owner: {owner?.name || 'Unknown'}
                          </div>
                        </div>
                      </div>
                      <select
                        value={currentTub?.id || ''}
                        onChange={(e) => handleAssignFishToTub(fish.id, e.target.value)}
                        className="border rounded px-3 py-1 text-sm"
                      >
                        <option value="">Not assigned</option>
                        {session.tubs.map((tub) => (
                          <option key={tub.id} value={tub.id}>
                            {tub.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 flex justify-between items-center border-t">
          <button
            onClick={handleDeleteSession}
            className="text-red-600 hover:text-red-800 text-sm"
          >
            Delete Session
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
