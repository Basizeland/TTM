import { useState } from 'react';
import type { TTMSession } from '../types';
import { useApp } from '../context/AppContext';
import {
  formatDateTime,
  getNextTransfer,
  getTimeUntilTransfer,
  getSessionProgress,
  getEstimatedEndDate,
  getTransferStatus,
} from '../utils/ttm';
import { SessionDetailModal } from './SessionDetailModal';

interface SessionCardProps {
  session: TTMSession;
}

export function SessionCard({ session }: SessionCardProps) {
  const { state, dispatch } = useApp();
  const [showDetail, setShowDetail] = useState(false);

  const progress = getSessionProgress(session);
  const nextTransfer = getNextTransfer(session);
  const timeUntil = nextTransfer ? getTimeUntilTransfer(nextTransfer) : null;
  const endDate = getEstimatedEndDate(session);

  const sessionFish = state.fish.filter((f) => session.fishIds.includes(f.id));

  const handleCompleteTransfer = () => {
    if (!nextTransfer) return;
    dispatch({
      type: 'COMPLETE_TRANSFER',
      payload: { sessionId: session.id, transferId: nextTransfer.id },
    });
  };

  return (
    <>
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        {/* Header */}
        <div
          className={`px-4 py-3 ${
            session.status === 'completed' ? 'bg-green-600' : 'bg-blue-600'
          } text-white`}
        >
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-lg">{session.name}</h3>
            <span
              className={`px-2 py-1 rounded text-sm ${
                session.status === 'completed'
                  ? 'bg-green-700'
                  : 'bg-blue-700'
              }`}
            >
              {session.status === 'completed' ? 'Completed' : 'Active'}
            </span>
          </div>
          <div className="text-sm opacity-90">
            Started: {formatDateTime(session.startDate)}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="px-4 py-3 border-b">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Progress</span>
            <span>
              {progress.completed} / {progress.total} transfers
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                session.status === 'completed' ? 'bg-green-500' : 'bg-blue-500'
              }`}
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
        </div>

        {/* Transfer Timeline */}
        <div className="px-4 py-3 border-b">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700">Transfers</span>
            {session.status !== 'completed' && nextTransfer && (
              <button
                onClick={handleCompleteTransfer}
                className="text-sm bg-green-100 text-green-700 px-3 py-1 rounded hover:bg-green-200"
              >
                Complete Transfer
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {session.transfers.map((transfer, idx) => {
              const status = getTransferStatus(transfer);
              return (
                <div
                  key={transfer.id}
                  className="flex-1 text-center"
                  title={formatDateTime(transfer.scheduledDate)}
                >
                  <div
                    className={`h-8 rounded flex items-center justify-center text-xs font-medium ${
                      status === 'completed'
                        ? 'bg-green-500 text-white'
                        : status === 'overdue'
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {idx + 1}
                    {transfer.hydrogenPeroxideBath && (
                      <span className="ml-1" title="H2O2 Bath">💧</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Next Transfer Info */}
        {session.status !== 'completed' && timeUntil && nextTransfer && (
          <div
            className={`px-4 py-3 border-b ${
              timeUntil.isOverdue ? 'bg-red-50' : 'bg-yellow-50'
            }`}
          >
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm text-gray-600">Next Transfer:</div>
                <div className="font-medium">
                  {formatDateTime(nextTransfer.scheduledDate)}
                </div>
              </div>
              <div
                className={`text-right ${
                  timeUntil.isOverdue ? 'text-red-600' : 'text-yellow-700'
                }`}
              >
                <div className="text-2xl font-bold">
                  {timeUntil.isOverdue ? '-' : ''}
                  {timeUntil.hours}h {timeUntil.minutes}m
                </div>
                <div className="text-sm">
                  {timeUntil.isOverdue ? 'OVERDUE' : 'remaining'}
                </div>
              </div>
            </div>
            {nextTransfer.hydrogenPeroxideBath && (
              <div className="mt-2 text-sm text-blue-600 flex items-center gap-1">
                💧 30 min Hydrogen Peroxide Bath required
              </div>
            )}
          </div>
        )}

        {/* Tubs Visual */}
        <div className="px-4 py-3 border-b">
          <div className="text-sm font-medium text-gray-700 mb-2">
            Tubs ({sessionFish.filter(f => f.status === 'alive').length} fish)
          </div>
          {sessionFish.length === 0 ? (
            <div className="text-sm text-gray-400">No fish assigned</div>
          ) : (
            (() => {
              // Only show tubs that have fish
              const tubsWithFish = session.tubs
                .map((tub) => ({
                  tub,
                  fish: sessionFish.filter(
                    (f) => tub.fishIds.includes(f.id) && f.status === 'alive'
                  ),
                }))
                .filter(({ fish }) => fish.length > 0);

              if (tubsWithFish.length === 0) {
                return <div className="text-sm text-gray-400">No fish in tubs yet</div>;
              }

              // Dynamic grid columns based on number of tubs
              const gridCols =
                tubsWithFish.length === 1
                  ? 'grid-cols-1'
                  : tubsWithFish.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3';

              return (
                <div className={`grid ${gridCols} gap-2`}>
                  {tubsWithFish.map(({ tub, fish: tubFish }) => (
                    <div
                      key={tub.id}
                      className="p-2 rounded border text-xs bg-blue-50 border-blue-200"
                    >
                      <div className="font-medium text-gray-600 mb-1">{tub.name}</div>
                      <div className="space-y-0.5">
                        {tubFish.slice(0, 3).map((fish) => {
                          const owner = state.owners.find((o) => o.id === fish.ownerId);
                          return (
                            <div key={fish.id} className="flex items-center gap-1 truncate">
                              <div
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: owner?.color || '#ccc' }}
                              />
                              <span className="truncate">
                                {fish.species}{fish.quantity > 1 ? ` x${fish.quantity}` : ''}
                              </span>
                            </div>
                          );
                        })}
                        {tubFish.length > 3 && (
                          <div className="text-gray-400">+{tubFish.length - 3} more</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()
          )}
          {/* Unassigned fish indicator */}
          {(() => {
            const unassignedFish = sessionFish.filter(
              (f) => f.status === 'alive' && !session.tubs.some((t) => t.fishIds.includes(f.id))
            );
            if (unassignedFish.length > 0) {
              return (
                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs">
                  <span className="text-yellow-700 font-medium">
                    {unassignedFish.length} unassigned fish
                  </span>
                </div>
              );
            }
            return null;
          })()}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-gray-50 flex justify-between items-center">
          <div className="text-sm text-gray-500">
            Est. End: {formatDateTime(endDate)}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (confirm(`Delete session "${session.name}"? This cannot be undone.`)) {
                  dispatch({ type: 'DELETE_SESSION', payload: session.id });
                }
              }}
              className="text-red-500 hover:text-red-700 text-sm"
              title="Delete session"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
            <button
              onClick={() => setShowDetail(true)}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              View Details →
            </button>
          </div>
        </div>
      </div>

      {showDetail && (
        <SessionDetailModal session={session} onClose={() => setShowDetail(false)} />
      )}
    </>
  );
}
