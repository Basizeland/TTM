import { useState } from 'react';
import type { TTMSession } from '../types';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { useNow } from '../hooks/useNow';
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
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const [showDetail, setShowDetail] = useState(false);
  const now = useNow();
  const canEdit = user?.role !== 'viewer';

  const progress = getSessionProgress(session);
  const nextTransfer = getNextTransfer(session);
  const timeUntil = nextTransfer ? getTimeUntilTransfer(nextTransfer, now) : null;
  const endDate = getEstimatedEndDate(session);
  const isCompleted = session.status === 'completed';
  const isCancelled = session.status === 'cancelled';

  const sessionFish = state.fish.filter((f) => session.fishIds.includes(f.id));

  return (
    <>
      <div className="card overflow-hidden shadow-lift">
        {/* Header */}
        <div className={`px-4 py-3 text-white ${
          isCompleted ? 'bg-kelp-600'
          : isCancelled ? 'bg-abyss-600'
          : 'bg-abyss-900 bg-[radial-gradient(400px_80px_at_15%_-20px,rgb(44_188_192/0.35),transparent_70%)]'
        }`}>
          <div className="flex justify-between items-center gap-2">
            <h3 className="font-display font-bold text-lg truncate">{session.name}</h3>
            <span className={`badge shrink-0 ${
              isCompleted ? 'bg-kelp-700 text-kelp-100'
              : isCancelled ? 'bg-abyss-800 text-abyss-100'
              : 'bg-lagoon-400/20 text-lagoon-200'
            }`}>
              {isCompleted ? 'Completed' : isCancelled ? 'Cancelled' : 'Active'}
            </span>
          </div>
          <div className="text-xs opacity-75 mt-0.5">Started {formatDateTime(session.startDate)}</div>
        </div>

        {/* Progress Bar */}
        <div className="px-4 py-3 border-b border-abyss-900/6">
          <div className="flex justify-between text-xs font-semibold text-abyss-900/50 mb-1.5 uppercase tracking-wider">
            <span>Progress</span>
            <span className="font-mono normal-case">{progress.completed}/{progress.total} transfers</span>
          </div>
          <div className="w-full bg-abyss-900/8 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-500 ${isCompleted ? 'bg-kelp-500' : 'bg-gradient-to-r from-lagoon-500 to-lagoon-400'}`}
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
        </div>

        {/* Transfer Timeline */}
        <div className="px-4 py-3 border-b border-abyss-900/6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-abyss-900/50">Transfers</span>
            {session.status === 'active' && nextTransfer && canEdit && (
              <button
                onClick={() => setShowDetail(true)}
                className="text-xs font-bold bg-kelp-100 text-kelp-700 px-3 py-1.5 rounded-lg hover:bg-kelp-200 transition-colors cursor-pointer active:scale-95"
              >
                Perform Transfer
              </button>
            )}
          </div>
          <div className="flex gap-1.5">
            {session.transfers.map((transfer, idx) => {
              const status = getTransferStatus(transfer, now);
              return (
                <div key={transfer.id} className="flex-1 text-center" title={formatDateTime(transfer.scheduledDate)}>
                  <div
                    className={`h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono transition-colors ${
                      status === 'completed'
                        ? 'bg-kelp-500 text-white'
                        : status === 'overdue'
                        ? 'bg-coral-500 text-white'
                        : 'bg-abyss-900/8 text-abyss-900/50'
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
        {session.status === 'active' && timeUntil && nextTransfer && (
          <div className={`px-4 py-3 border-b ${timeUntil.isOverdue ? 'bg-coral-50 border-coral-100' : 'bg-sand-50 border-sand-100'}`}>
            <div className="flex justify-between items-center">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Next Transfer</div>
                <div className="font-medium text-sm text-abyss-900">{formatDateTime(nextTransfer.scheduledDate)}</div>
              </div>
              <div className={`text-right ${timeUntil.isOverdue ? 'text-coral-600' : 'text-sand-700'}`}>
                <div className="font-mono text-2xl font-bold leading-none">
                  {timeUntil.isOverdue ? '-' : ''}{timeUntil.hours}h {timeUntil.minutes}m
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wider mt-0.5">
                  {timeUntil.isOverdue ? 'Overdue' : 'remaining'}
                </div>
              </div>
            </div>
            {nextTransfer.hydrogenPeroxideBath && (
              <div className="mt-2 text-sm text-lagoon-700 font-medium flex items-center gap-1">
                💧 30 min Hydrogen Peroxide Bath required
              </div>
            )}
          </div>
        )}

        {/* Tubs Visual */}
        <div className="px-4 py-3 border-b border-abyss-900/6">
          <div className="text-xs font-semibold uppercase tracking-wider text-abyss-900/50 mb-2">
            Tubs · {sessionFish.filter(f => f.status === 'alive').reduce((s, f) => s + f.quantity, 0)} fish
          </div>
          {sessionFish.length === 0 ? (
            <div className="text-sm text-abyss-900/40">No fish assigned</div>
          ) : (
            (() => {
              const tubsWithFish = session.tubs
                .map((tub) => ({
                  tub,
                  fish: sessionFish.filter(
                    (f) => tub.fishIds.includes(f.id) && f.status === 'alive'
                  ),
                }))
                .filter(({ fish }) => fish.length > 0);

              if (tubsWithFish.length === 0) {
                return <div className="text-sm text-abyss-900/40">No fish in tubs yet</div>;
              }

              const gridCols =
                tubsWithFish.length === 1
                  ? 'grid-cols-1'
                  : tubsWithFish.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3';

              return (
                <div className={`grid ${gridCols} gap-2`}>
                  {tubsWithFish.map(({ tub, fish: tubFish }) => (
                    <div key={tub.id} className="p-2 rounded-xl border text-xs bg-lagoon-50 border-lagoon-200">
                      <div className="font-bold text-lagoon-800 mb-1">{tub.name}</div>
                      <div className="space-y-0.5">
                        {tubFish.slice(0, 3).map((fish) => {
                          const owner = state.owners.find((o) => o.id === fish.ownerId);
                          return (
                            <div key={fish.id} className="flex items-center gap-1 truncate">
                              <div
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: owner?.color || '#ccc' }}
                              />
                              <span className="truncate text-abyss-800">
                                {fish.species}{fish.quantity > 1 ? ` ×${fish.quantity}` : ''}
                              </span>
                            </div>
                          );
                        })}
                        {tubFish.length > 3 && (
                          <div className="text-abyss-900/40">+{tubFish.length - 3} more</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()
          )}
          {(() => {
            const unassignedFish = sessionFish.filter(
              (f) => f.status === 'alive' && !session.tubs.some((t) => t.fishIds.includes(f.id))
            );
            if (unassignedFish.length > 0) {
              return (
                <div className="mt-2 p-2 bg-sand-50 border border-sand-200 rounded-xl text-xs">
                  <span className="text-sand-700 font-bold">
                    {unassignedFish.length} unassigned fish
                  </span>
                </div>
              );
            }
            return null;
          })()}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-abyss-900/2 flex justify-between items-center">
          <div className="text-xs text-abyss-900/45">
            Est. end {formatDateTime(endDate)}
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                onClick={() => {
                  if (confirm(`Delete session "${session.name}"? This cannot be undone.`)) {
                    dispatch({ type: 'DELETE_SESSION', payload: session.id });
                    toast(`Deleted session ${session.name}`, 'info');
                  }
                }}
                className="icon-btn hover:text-coral-600 hover:bg-coral-50"
                title="Delete session"
              >
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
            <button
              onClick={() => setShowDetail(true)}
              className="text-lagoon-700 hover:text-lagoon-500 text-sm font-bold cursor-pointer"
            >
              Details →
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
