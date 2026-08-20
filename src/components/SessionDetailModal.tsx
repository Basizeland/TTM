import { useState } from 'react';
import type { TTMSession, Tub, MortalityLog } from '../types';
import { useApp } from '../context/AppContext';
import { TransferCompletionModal } from './TransferCompletionModal';
import { useNow } from '../hooks/useNow';
import {
  formatDateTime,
  getTransferStatus,
  getTimeUntilTransfer,
  generateId,
  getAvailableFish,
} from '../utils/ttm';

interface SessionDetailModalProps {
  session: TTMSession;
  onClose: () => void;
}

export function SessionDetailModal({ session, onClose }: SessionDetailModalProps) {
  const { state, dispatch } = useApp();
  const [activeTab, setActiveTab] = useState<'timeline' | 'tubs' | 'fish' | 'mortality'>('timeline');
  const [showAddFish, setShowAddFish] = useState(false);
  const [deathModal, setDeathModal] = useState<{ fishId: string; quantity: number } | null>(null);
  const [deathQuantity, setDeathQuantity] = useState(1);
  const [deathNotes, setDeathNotes] = useState('');
  const [transferToComplete, setTransferToComplete] = useState<string | null>(null);
  const now = useNow();
  const pendingTransferToComplete = transferToComplete &&
    session.transfers.find((transfer) => transfer.id === transferToComplete)?.status !== 'completed'
    ? transferToComplete
    : null;

  const sessionFish = state.fish.filter((f) => session.fishIds.includes(f.id) && f.status === 'alive');
  const availableFish = getAvailableFish(state, session.id)
    .filter((fish) => !session.fishIds.includes(fish.id));
  const sessionMortality = state.mortalityLog.filter((log) => log.sessionId === session.id);

  const handleCompleteTransfer = (transferId: string) => {
    setTransferToComplete(transferId);
  };

  const handleDeleteSession = () => {
    if (confirm('Are you sure you want to delete this session?')) {
      dispatch({ type: 'DELETE_SESSION', payload: session.id });
      onClose();
    }
  };

  const handleAssignFishToTub = (fishId: string, tubId: string) => {
    dispatch({
      type: 'ASSIGN_FISH_TO_TUB',
      payload: { sessionId: session.id, fishId, tubId: tubId || null },
    });
  };

  const handleAddFishToSession = (fishId: string) => {
    dispatch({
      type: 'ADD_FISH_TO_SESSION',
      payload: { sessionId: session.id, fishId },
    });
  };

  const handleRemoveFishFromSession = (fishId: string) => {
    if (confirm('Remove this fish from the session?')) {
      dispatch({
        type: 'REMOVE_FISH_FROM_SESSION',
        payload: { sessionId: session.id, fishId },
      });
    }
  };

  const handleMarkDeceased = () => {
    if (!deathModal) return;

    const fish = state.fish.find((f) => f.id === deathModal.fishId);
    if (!fish) return;

    const currentTub = session.tubs.find((t) => t.fishIds.includes(fish.id));

    // Log the mortality
    const mortalityLog: MortalityLog = {
      id: generateId(),
      fishId: fish.id,
      sessionId: session.id,
      species: fish.species,
      ownerId: fish.ownerId,
      quantity: deathQuantity,
      date: new Date(),
      tubId: currentTub?.id,
      notes: deathNotes || undefined,
    };

    dispatch({ type: 'RECORD_MORTALITY', payload: mortalityLog });

    setDeathModal(null);
    setDeathQuantity(1);
    setDeathNotes('');
  };

  const getFishTub = (fishId: string): Tub | undefined => {
    return session.tubs.find((t) => t.fishIds.includes(fishId));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="session-detail-title">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className={`px-6 py-4 ${session.status === 'completed' ? 'bg-green-600' : 'bg-blue-600'} text-white`}>
          <div className="flex justify-between items-start">
            <div>
              <h2 id="session-detail-title" className="text-xl font-semibold">{session.name}</h2>
              <p className="text-sm opacity-90">
                Started: {formatDateTime(session.startDate)}
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close session details"
              className="text-white/80 hover:text-white p-1"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b flex" role="tablist" aria-label="Session detail sections">
          {(['timeline', 'tubs', 'fish', 'mortality'] as const).map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 font-medium capitalize ${
                activeTab === tab
                  ? 'border-b-2 border-blue-600 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab === 'mortality' ? `Deaths (${sessionMortality.length})` : tab}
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
                const status = getTransferStatus(transfer, now);
                const time = getTimeUntilTransfer(transfer, now);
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
                              H2O2 Bath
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
                        {status === 'completed' && (
                          <div className="mt-2 text-xs text-gray-600 space-y-0.5">
                            {transfer.actualStartDate && <div>Actual start: {formatDateTime(transfer.actualStartDate)}</div>}
                            {transfer.completedByUserId && <div>Staff ID: {transfer.completedByUserId}</div>}
                            {transfer.movements && <div>Recorded movements: {transfer.movements.length}</div>}
                            {transfer.checklist && <div>Preparation checklist: complete</div>}
                            {transfer.notes && <div>Notes: {transfer.notes}</div>}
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
                    {status !== 'completed' && session.transfers.find((item) => item.status !== 'completed')?.id === transfer.id && (
                      <button
                        onClick={() => handleCompleteTransfer(transfer.id)}
                        className="mt-3 w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700"
                      >
                        Perform Transfer
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'tubs' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {session.tubs.map((tub) => {
                  const tubFish = sessionFish.filter((f) =>
                    tub.fishIds.includes(f.id)
                  );
                  return (
                    <div
                      key={tub.id}
                      className="border-2 border-dashed border-gray-300 rounded-lg p-4 bg-gray-50 min-h-[120px]"
                    >
                      <h4 className="font-semibold text-lg mb-2 text-gray-700">{tub.name}</h4>
                      {tubFish.length === 0 ? (
                        <p className="text-gray-400 text-sm italic">Drag fish here or assign below</p>
                      ) : (
                        <div className="space-y-2">
                          {tubFish.map((fish) => {
                            const owner = state.owners.find(
                              (o) => o.id === fish.ownerId
                            );
                            return (
                              <div
                                key={fish.id}
                                className="flex items-center justify-between gap-2 text-sm bg-white p-2 rounded border"
                              >
                                <div className="flex items-center gap-2">
                                  <div
                                    className="w-3 h-3 rounded-full shrink-0"
                                    style={{ backgroundColor: owner?.color }}
                                  />
                                  <span className="truncate">
                                    {fish.species}
                                    {fish.quantity > 1 && ` x${fish.quantity}`}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleAssignFishToTub(fish.id, '')}
                                  className="text-gray-400 hover:text-red-500 shrink-0"
                                  title="Remove from tub"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Unassigned Fish */}
              {sessionFish.filter((f) => !getFishTub(f.id)).length > 0 && (
                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-700 mb-3">Unassigned Fish</h4>
                  <div className="space-y-2">
                    {sessionFish.filter((f) => !getFishTub(f.id)).map((fish) => {
                      const owner = state.owners.find((o) => o.id === fish.ownerId);
                      return (
                        <div
                          key={fish.id}
                          className="flex items-center justify-between p-2 bg-yellow-50 border border-yellow-200 rounded"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: owner?.color }}
                            />
                            <span>{fish.species}{fish.quantity > 1 && ` x${fish.quantity}`}</span>
                            <span className="text-gray-500 text-sm">({owner?.name})</span>
                          </div>
                          <select
                            value=""
                            onChange={(e) => handleAssignFishToTub(fish.id, e.target.value)}
                            className="border rounded px-2 py-1 text-sm"
                          >
                            <option value="">Assign to tub...</option>
                            {session.tubs.map((tub) => (
                              <option key={tub.id} value={tub.id}>
                                {tub.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'fish' && (
            <div className="space-y-4">
              {/* Add Fish Button */}
              {session.status === 'active' && (
                <div className="flex justify-end">
                  <button
                    onClick={() => setShowAddFish(!showAddFish)}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Add Fish to Session
                  </button>
                </div>
              )}

              {/* Add Fish Panel */}
              {showAddFish && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h4 className="font-medium text-green-800 mb-3">Available Fish</h4>
                  {availableFish.length === 0 ? (
                    <p className="text-green-700 text-sm">No available fish to add. Add new fish in the Fish tab first.</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {availableFish.map((fish) => {
                        const owner = state.owners.find((o) => o.id === fish.ownerId);
                        return (
                          <div
                            key={fish.id}
                            className="flex items-center justify-between p-2 bg-white rounded border"
                          >
                            <div className="flex items-center gap-2">
                              <div
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: owner?.color }}
                              />
                              <span>{fish.species}{fish.quantity > 1 && ` x${fish.quantity}`}</span>
                              <span className="text-gray-500 text-sm">({owner?.name})</span>
                            </div>
                            <button
                              onClick={() => handleAddFishToSession(fish.id)}
                              className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700"
                            >
                              Add
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Session Fish List */}
              {sessionFish.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No fish assigned to this session.
                </p>
              ) : (
                <div className="space-y-2">
                  {sessionFish.map((fish) => {
                    const owner = state.owners.find((o) => o.id === fish.ownerId);
                    const currentTub = getFishTub(fish.id);
                    return (
                      <div
                        key={fish.id}
                        className="flex items-center justify-between p-3 border rounded-lg bg-white"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-4 h-4 rounded-full shrink-0"
                            style={{ backgroundColor: owner?.color }}
                          />
                          <div>
                            <div className="font-medium">
                              {fish.species}
                              {fish.quantity > 1 && ` x ${fish.quantity}`}
                            </div>
                            <div className="text-sm text-gray-500">
                              Owner: {owner?.name || 'Unknown'}
                              {currentTub && ` • ${currentTub.name}`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={currentTub?.id || ''}
                            onChange={(e) => handleAssignFishToTub(fish.id, e.target.value)}
                            className="border rounded px-2 py-1 text-sm"
                          >
                            <option value="">No tub</option>
                            {session.tubs.map((tub) => (
                              <option key={tub.id} value={tub.id}>
                                {tub.name}
                              </option>
                            ))}
                          </select>
                          {session.status === 'active' && (
                            <>
                              <button
                                onClick={() => {
                                  setDeathModal({ fishId: fish.id, quantity: fish.quantity });
                                  setDeathQuantity(1);
                                }}
                                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                                title="Mark as deceased"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleRemoveFishFromSession(fish.id)}
                                className="p-2 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded"
                                title="Remove from session"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                </svg>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'mortality' && (
            <div className="space-y-4">
              {sessionMortality.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>No deaths recorded in this session.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-gray-100 p-3 rounded-lg">
                    <div className="text-sm text-gray-600">
                      Total deaths: <span className="font-semibold text-red-600">{sessionMortality.reduce((sum, log) => sum + log.quantity, 0)}</span>
                    </div>
                  </div>
                  {sessionMortality.map((log) => {
                    const owner = state.owners.find((o) => o.id === log.ownerId);
                    const tub = session.tubs.find((t) => t.id === log.tubId);
                    return (
                      <div
                        key={log.id}
                        className="border border-red-200 bg-red-50 rounded-lg p-4"
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-4 h-4 rounded-full shrink-0"
                              style={{ backgroundColor: owner?.color }}
                            />
                            <div>
                              <div className="font-medium text-red-800">
                                {log.species}
                                {log.quantity > 1 && ` x ${log.quantity}`}
                              </div>
                              <div className="text-sm text-red-600">
                                Owner: {owner?.name || 'Unknown'}
                                {tub && ` • ${tub.name}`}
                              </div>
                              {log.notes && (
                                <div className="text-sm text-gray-600 mt-1">
                                  Note: {log.notes}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="text-sm text-gray-500">
                            {formatDateTime(log.date)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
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

      {pendingTransferToComplete && (
        <TransferCompletionModal
          session={session}
          transferId={pendingTransferToComplete}
          fish={sessionFish}
          onClose={() => setTransferToComplete(null)}
          onSubmit={(payload) => {
            dispatch({ type: 'COMPLETE_TRANSFER', payload });
          }}
        />
      )}

      {/* Death Modal */}
      {deathModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60" role="dialog" aria-modal="true" aria-labelledby="record-death-title">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="px-6 py-4 bg-red-600 text-white rounded-t-lg">
              <h3 id="record-death-title" className="text-lg font-semibold">Record Fish Death</h3>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-gray-600">
                How many fish died?
              </p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantity (max: {deathModal.quantity})
                </label>
                <input
                  type="number"
                  value={deathQuantity}
                  onChange={(e) => setDeathQuantity(Math.min(deathModal.quantity, Math.max(1, Number(e.target.value))))}
                  min={1}
                  max={deathModal.quantity}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (optional)
                </label>
                <textarea
                  value={deathNotes}
                  onChange={(e) => setDeathNotes(e.target.value)}
                  placeholder="e.g., Cause of death, observations..."
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => {
                  setDeathModal(null);
                  setDeathQuantity(1);
                  setDeathNotes('');
                }}
                className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleMarkDeceased}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Record Death
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
