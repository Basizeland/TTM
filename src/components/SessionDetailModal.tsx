import { useState } from 'react';
import type { TTMSession, Tub, MortalityLog } from '../types';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { ModalPortal } from './ModalPortal';
import { TransferCompletionModal } from './TransferCompletionModal';
import { useNow } from '../hooks/useNow';
import {
  formatDateTime,
  getTransferStatus,
  getTimeUntilTransfer,
  generateId,
  getAvailableFish,
  toLocalDateTimeInput,
} from '../utils/ttm';

interface SessionDetailModalProps {
  session: TTMSession;
  onClose: () => void;
}

export function SessionDetailModal({ session, onClose }: SessionDetailModalProps) {
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'timeline' | 'tubs' | 'fish' | 'notes' | 'mortality'>('timeline');
  const [noteText, setNoteText] = useState('');
  const [showAddFish, setShowAddFish] = useState(false);
  const [deathModal, setDeathModal] = useState<{ fishId: string; quantity: number } | null>(null);
  const [deathQuantity, setDeathQuantity] = useState(1);
  const [deathNotes, setDeathNotes] = useState('');
  const [transferToComplete, setTransferToComplete] = useState<string | null>(null);
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleStart, setRescheduleStart] = useState('');
  const now = useNow();
  const canEdit = user?.role !== 'viewer';
  const isManager = user?.role === 'manager' || user?.role === 'admin';
  const pendingTransferToComplete = transferToComplete &&
    session.transfers.find((transfer) => transfer.id === transferToComplete)?.status !== 'completed'
    ? transferToComplete
    : null;

  const sessionFish = state.fish.filter((f) => session.fishIds.includes(f.id) && f.status === 'alive');
  const availableFish = getAvailableFish(state, session.id)
    .filter((fish) => !session.fishIds.includes(fish.id));
  const sessionMortality = state.mortalityLog.filter((log) => log.sessionId === session.id);
  const isCompleted = session.status === 'completed';
  // The schedule can move until the first transfer is completed
  const canReschedule = canEdit && session.status === 'active' &&
    session.transfers.every((transfer) => transfer.status !== 'completed');

  const handleAddNote = () => {
    const text = noteText.trim();
    if (!text) return;
    dispatch({
      type: 'ADD_SESSION_NOTE',
      payload: { sessionId: session.id, note: { id: generateId(), date: new Date(), text } },
    });
    setNoteText('');
    toast('Observation noted');
  };

  const handleCancelSession = () => {
    if (confirm(`Cancel "${session.name}"? The record is kept and its fish become available again.`)) {
      dispatch({ type: 'CANCEL_SESSION', payload: session.id });
      toast(`Session ${session.name} cancelled`, 'info');
    }
  };

  const handleReschedule = () => {
    const startDate = new Date(rescheduleStart);
    if (Number.isNaN(startDate.getTime())) return;
    dispatch({ type: 'RESCHEDULE_SESSION', payload: { sessionId: session.id, startDate } });
    toast('Session start time updated — transfers rescheduled');
    setShowReschedule(false);
  };

  const handleDeleteSession = () => {
    if (confirm('Are you sure you want to delete this session?')) {
      dispatch({ type: 'DELETE_SESSION', payload: session.id });
      toast(`Deleted session ${session.name}`, 'info');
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
    toast(`Loss recorded: ${fish.species}${deathQuantity > 1 ? ` ×${deathQuantity}` : ''}`, 'info');

    setDeathModal(null);
    setDeathQuantity(1);
    setDeathNotes('');
  };

  const getFishTub = (fishId: string): Tub | undefined => {
    return session.tubs.find((t) => t.fishIds.includes(fishId));
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="session-detail-title" onClick={onClose}>
      <div className="modal-panel max-w-4xl max-h-[92vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={`px-5 py-4 text-white shrink-0 ${isCompleted ? 'bg-kelp-600' : 'bg-abyss-900 bg-[radial-gradient(500px_90px_at_15%_-20px,rgb(44_188_192/0.35),transparent_70%)]'}`}>
          <div className="flex justify-between items-start gap-3">
            <div className="min-w-0">
              <h2 id="session-detail-title" className="font-display text-xl font-bold truncate">{session.name}</h2>
              <p className="text-sm opacity-75 flex items-center gap-1.5">
                Started {formatDateTime(session.startDate)}
                {canReschedule && (
                  <button
                    onClick={() => {
                      setRescheduleStart(toLocalDateTimeInput(new Date(session.startDate)));
                      setShowReschedule(true);
                    }}
                    className="p-1 rounded-lg text-lagoon-200/80 hover:text-white hover:bg-white/10 cursor-pointer"
                    title="Adjust start time"
                    aria-label="Adjust session start time"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                )}
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close session details"
              className="text-white/70 hover:text-white p-1 cursor-pointer shrink-0"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-abyss-900/10 flex bg-white shrink-0 overflow-x-auto" role="tablist" aria-label="Session detail sections">
          {(['timeline', 'tubs', 'fish', 'notes', 'mortality'] as const).map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 sm:px-6 py-3 font-semibold capitalize text-sm whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === tab
                  ? 'border-b-2 border-lagoon-600 text-lagoon-700'
                  : 'text-abyss-900/50 hover:text-abyss-800'
              }`}
            >
              {tab === 'mortality'
                ? `Losses (${sessionMortality.length})`
                : tab === 'notes'
                ? `Notes (${session.observations?.length ?? 0})`
                : tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {activeTab === 'timeline' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 mb-2 p-4 card">
                <div className="text-center">
                  <div className="font-mono text-3xl font-bold text-lagoon-700">
                    {session.transfers.filter((t) => t.status === 'completed').length}
                  </div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-abyss-900/45">Completed</div>
                </div>
                <div className="text-2xl text-abyss-900/20">/</div>
                <div className="text-center">
                  <div className="font-mono text-3xl font-bold text-abyss-900/35">
                    {session.transfers.length}
                  </div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-abyss-900/45">Total</div>
                </div>
              </div>

              {session.transfers.map((transfer, idx) => {
                const status = getTransferStatus(transfer, now);
                const time = getTimeUntilTransfer(transfer, now);
                const completedBy = transfer.completedByUserId === user?.id ? user?.username : transfer.completedByUserId;
                return (
                  <div
                    key={transfer.id}
                    className={`border rounded-2xl p-4 bg-white ${
                      status === 'completed'
                        ? 'border-kelp-200 bg-kelp-50/60'
                        : status === 'overdue'
                        ? 'border-coral-200 bg-coral-50/60'
                        : 'border-abyss-900/10'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-lg text-abyss-900">
                            Transfer {idx + 1}
                          </span>
                          {transfer.hydrogenPeroxideBath && (
                            <span className="badge bg-lagoon-100 text-lagoon-700">H2O2 Bath</span>
                          )}
                        </div>
                        <div className="text-abyss-900/60 text-sm">
                          {formatDateTime(transfer.scheduledDate)}
                        </div>
                        {transfer.completedDate && (
                          <div className="text-kelp-600 text-sm mt-1">
                            Completed {formatDateTime(transfer.completedDate)}
                          </div>
                        )}
                        {status === 'completed' && (
                          <div className="mt-2 text-xs text-abyss-900/55 space-y-0.5">
                            {transfer.actualStartDate && <div>Actual start: {formatDateTime(transfer.actualStartDate)}</div>}
                            {transfer.completedByUserId && <div>Staff: {completedBy}</div>}
                            {transfer.movements && <div>Recorded movements: {transfer.movements.length}</div>}
                            {transfer.outcomes && (
                              <div>
                                Exit outcomes:{' '}
                                {[
                                  transfer.outcomes.filter((o) => o.outcome === 'pickedUp').length &&
                                    `${transfer.outcomes.filter((o) => o.outcome === 'pickedUp').length} picked up`,
                                  transfer.outcomes.filter((o) => o.outcome === 'holding').length &&
                                    `${transfer.outcomes.filter((o) => o.outcome === 'holding').length} to holding tank`,
                                ].filter(Boolean).join(' · ')}
                              </div>
                            )}
                            {transfer.checklist && <div>Preparation checklist: complete</div>}
                            {transfer.notes && <div>Notes: {transfer.notes}</div>}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {status === 'completed' ? (
                          <span className="badge bg-kelp-500 text-white px-3 py-1">Completed</span>
                        ) : status === 'overdue' ? (
                          <div>
                            <span className="badge bg-coral-500 text-white px-3 py-1">Overdue</span>
                            <div className="text-coral-600 font-mono font-bold mt-1">
                              -{time.hours}h {time.minutes}m
                            </div>
                          </div>
                        ) : (
                          <div className="text-abyss-900/60 font-mono text-sm">
                            {time.hours}h {time.minutes}m remaining
                          </div>
                        )}
                      </div>
                    </div>
                    {canEdit && session.status === 'active' && status !== 'completed' &&
                      session.transfers.find((item) => item.status !== 'completed')?.id === transfer.id && (
                      <button
                        onClick={() => setTransferToComplete(transfer.id)}
                        className="mt-3 w-full btn-primary"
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
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {session.tubs.map((tub) => {
                  const tubFish = sessionFish.filter((f) => tub.fishIds.includes(f.id));
                  return (
                    <div
                      key={tub.id}
                      className="border-2 border-dashed border-abyss-900/15 rounded-2xl p-3 bg-white min-h-[120px]"
                    >
                      <h4 className="font-display font-bold mb-2 text-abyss-800">{tub.name}</h4>
                      {tubFish.length === 0 ? (
                        <p className="text-abyss-900/35 text-xs italic">Empty — assign fish below</p>
                      ) : (
                        <div className="space-y-1.5">
                          {tubFish.map((fish) => {
                            const owner = state.owners.find((o) => o.id === fish.ownerId);
                            return (
                              <div
                                key={fish.id}
                                className="flex items-center justify-between gap-2 text-xs bg-lagoon-50 border border-lagoon-100 p-2 rounded-lg"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: owner?.color }}
                                  />
                                  <span className="truncate font-medium text-abyss-900">
                                    {fish.species}
                                    {fish.quantity > 1 && ` ×${fish.quantity}`}
                                  </span>
                                </div>
                                {canEdit && (
                                  <button
                                    onClick={() => handleAssignFishToTub(fish.id, '')}
                                    className="text-abyss-900/30 hover:text-coral-500 shrink-0 cursor-pointer"
                                    title="Remove from tub"
                                  >
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  </button>
                                )}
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
                <div className="border-t border-abyss-900/10 pt-4">
                  <h4 className="font-semibold text-abyss-800 mb-3 text-sm">Unassigned Fish</h4>
                  <div className="space-y-2">
                    {sessionFish.filter((f) => !getFishTub(f.id)).map((fish) => {
                      const owner = state.owners.find((o) => o.id === fish.ownerId);
                      return (
                        <div
                          key={fish.id}
                          className="flex items-center justify-between gap-2 p-2.5 bg-sand-50 border border-sand-200 rounded-xl"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: owner?.color }}
                            />
                            <span className="text-sm font-medium truncate">
                              {fish.species}{fish.quantity > 1 && ` ×${fish.quantity}`}
                            </span>
                            <span className="text-abyss-900/50 text-xs shrink-0">({owner?.name})</span>
                          </div>
                          {canEdit && (
                            <select
                              value=""
                              onChange={(e) => handleAssignFishToTub(fish.id, e.target.value)}
                              className="input w-auto py-1 text-xs"
                            >
                              <option value="">Assign to tub…</option>
                              {session.tubs.map((tub) => (
                                <option key={tub.id} value={tub.id}>{tub.name}</option>
                              ))}
                            </select>
                          )}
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
              {session.status === 'active' && canEdit && (
                <div className="flex justify-end">
                  <button onClick={() => setShowAddFish(!showAddFish)} className="btn-primary">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    Add Fish to Session
                  </button>
                </div>
              )}

              {showAddFish && (
                <div className="bg-kelp-50 border border-kelp-200 rounded-2xl p-4">
                  <h4 className="font-semibold text-kelp-700 mb-3 text-sm">Available Fish</h4>
                  {availableFish.length === 0 ? (
                    <p className="text-kelp-700 text-sm">No available fish to add. Add new fish in the Fish tab first.</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {availableFish.map((fish) => {
                        const owner = state.owners.find((o) => o.id === fish.ownerId);
                        return (
                          <div
                            key={fish.id}
                            className="flex items-center justify-between p-2 bg-white rounded-xl border border-abyss-900/8"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: owner?.color }}
                              />
                              <span className="text-sm font-medium truncate">
                                {fish.species}{fish.quantity > 1 && ` ×${fish.quantity}`}
                              </span>
                              <span className="text-abyss-900/50 text-xs shrink-0">({owner?.name})</span>
                            </div>
                            <button
                              onClick={() => handleAddFishToSession(fish.id)}
                              className="btn-primary px-3 py-1 text-xs"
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

              {sessionFish.length === 0 ? (
                <p className="text-abyss-900/50 text-center py-8 text-sm">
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
                        className="flex items-center justify-between gap-2 p-3 border border-abyss-900/10 rounded-xl bg-white"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-4 h-4 rounded-full shrink-0"
                            style={{ backgroundColor: owner?.color }}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-abyss-900 truncate">
                              {fish.species}
                              {fish.quantity > 1 && ` ×${fish.quantity}`}
                            </div>
                            <div className="text-xs text-abyss-900/50 truncate">
                              {owner?.name || 'Unknown'}
                              {currentTub && ` · ${currentTub.name}`}
                            </div>
                          </div>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <select
                              value={currentTub?.id || ''}
                              onChange={(e) => handleAssignFishToTub(fish.id, e.target.value)}
                              className="input w-auto py-1 text-xs"
                            >
                              <option value="">No tub</option>
                              {session.tubs.map((tub) => (
                                <option key={tub.id} value={tub.id}>{tub.name}</option>
                              ))}
                            </select>
                            {session.status === 'active' && (
                              <>
                                <button
                                  onClick={() => {
                                    setDeathModal({ fishId: fish.id, quantity: fish.quantity });
                                    setDeathQuantity(1);
                                  }}
                                  className="icon-btn hover:text-coral-600 hover:bg-coral-50"
                                  title="Record a loss"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => handleRemoveFishFromSession(fish.id)}
                                  className="icon-btn hover:text-sand-600 hover:bg-sand-50"
                                  title="Remove from session"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                  </svg>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-4">
              {canEdit && (
                <div className="card p-3">
                  <label htmlFor="session-note" className="label">Add an observation</label>
                  <div className="flex gap-2">
                    <input
                      id="session-note"
                      type="text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAddNote(); }}
                      placeholder="e.g., All fish eating well, one clamped fin on the tang…"
                      className="input"
                    />
                    <button onClick={handleAddNote} disabled={!noteText.trim()} className="btn-primary shrink-0">
                      Add
                    </button>
                  </div>
                </div>
              )}

              {(session.observations?.length ?? 0) === 0 ? (
                <div className="text-center py-8 text-abyss-900/50 text-sm border border-dashed border-abyss-900/15 rounded-xl">
                  No observations recorded yet. Daily eating/behaviour notes live here.
                </div>
              ) : (
                <div className="card overflow-hidden divide-y divide-abyss-900/6">
                  {[...(session.observations ?? [])].reverse().map((observation) => (
                    <div key={observation.id} className="px-4 py-3 flex items-start gap-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-lagoon-400 shrink-0 mt-1.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-abyss-900">{observation.text}</p>
                        <p className="text-[11px] text-abyss-900/40">
                          {formatDateTime(new Date(observation.date))}
                          {observation.byUsername && ` · ${observation.byUsername}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'mortality' && (
            <div className="space-y-4">
              {sessionMortality.length === 0 ? (
                <div className="text-center py-8 text-abyss-900/50">
                  <svg className="w-12 h-12 mx-auto text-kelp-300 mb-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-sm">No losses recorded in this session.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="card p-3">
                    <div className="text-sm text-abyss-900/60">
                      Total losses: <span className="font-mono font-bold text-coral-600">{sessionMortality.reduce((sum, log) => sum + log.quantity, 0)}</span>
                    </div>
                  </div>
                  {sessionMortality.map((log) => {
                    const owner = state.owners.find((o) => o.id === log.ownerId);
                    const tub = session.tubs.find((t) => t.id === log.tubId);
                    return (
                      <div key={log.id} className="border border-coral-200 bg-coral-50/70 rounded-2xl p-4">
                        <div className="flex justify-between items-start gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-4 h-4 rounded-full shrink-0"
                              style={{ backgroundColor: owner?.color }}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-coral-700 text-sm">
                                {log.species}
                                {log.quantity > 1 && ` ×${log.quantity}`}
                              </div>
                              <div className="text-xs text-coral-600/80">
                                {owner?.name || 'Unknown'}
                                {tub && ` · ${tub.name}`}
                              </div>
                              {log.notes && (
                                <div className="text-xs text-abyss-900/60 mt-1">Note: {log.notes}</div>
                              )}
                            </div>
                          </div>
                          <div className="text-xs text-abyss-900/45 shrink-0">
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
        <div className="px-5 py-4 bg-white/60 flex justify-between items-center border-t border-abyss-900/8 shrink-0">
          {isManager ? (
            <div className="flex items-center gap-4">
              <button onClick={handleDeleteSession} className="text-coral-600 hover:text-coral-500 text-sm font-semibold cursor-pointer">
                Delete Session
              </button>
              {session.status === 'active' && (
                <button
                  onClick={handleCancelSession}
                  className="text-abyss-900/55 hover:text-abyss-900 text-sm font-semibold cursor-pointer"
                  title="Keep the record but stop the session; fish become available again"
                >
                  Cancel Session
                </button>
              )}
            </div>
          ) : <span />}
          <button onClick={onClose} className="btn-outline">
            Close
          </button>
        </div>
      </div>

      {pendingTransferToComplete && (
        <div onClick={(e) => e.stopPropagation()}>
          <TransferCompletionModal
            session={session}
            transferId={pendingTransferToComplete}
            fish={sessionFish}
            onClose={() => setTransferToComplete(null)}
            onSubmit={(payload) => {
              dispatch({ type: 'COMPLETE_TRANSFER', payload });
              toast('Transfer recorded');
            }}
          />
        </div>
      )}

      {/* Reschedule Modal */}
      {showReschedule && (
        <div
          className="modal-backdrop z-60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-title"
          onClick={(e) => { e.stopPropagation(); setShowReschedule(false); }}
        >
          <div className="modal-panel max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 bg-abyss-900 text-white bg-[radial-gradient(400px_80px_at_15%_-20px,rgb(44_188_192/0.35),transparent_70%)]">
              <h3 id="reschedule-title" className="font-display text-lg font-bold">Adjust Start Time</h3>
              <p className="text-sm text-lagoon-100/70">All transfers are rescheduled from the new start.</p>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="reschedule-start" className="label">Actual start date &amp; time</label>
                <input
                  id="reschedule-start"
                  type="datetime-local"
                  value={rescheduleStart}
                  onChange={(e) => setRescheduleStart(e.target.value)}
                  className="input"
                  autoFocus
                />
              </div>
              <p className="text-xs text-abyss-900/50">
                Each transfer moves to the new start plus {session.transferIntervalHours} hours per step.
                Rescheduling is only possible before the first transfer is completed.
              </p>
            </div>
            <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end gap-2">
              <button onClick={() => setShowReschedule(false)} className="btn-ghost">Cancel</button>
              <button onClick={handleReschedule} className="btn-primary">Update Schedule</button>
            </div>
          </div>
        </div>
      )}

      {/* Death Modal */}
      {deathModal && (
        <div
          className="modal-backdrop z-60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-death-title"
          onClick={(e) => { e.stopPropagation(); setDeathModal(null); }}
        >
          <div className="modal-panel max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 bg-coral-600 text-white">
              <h3 id="record-death-title" className="font-display text-lg font-bold">Record a Loss</h3>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-abyss-900/70 text-sm">How many fish were lost?</p>
              <div>
                <label htmlFor="death-quantity" className="label">Quantity (max {deathModal.quantity})</label>
                <input
                  id="death-quantity"
                  type="number"
                  value={deathQuantity}
                  onChange={(e) => setDeathQuantity(Math.min(deathModal.quantity, Math.max(1, Number(e.target.value))))}
                  min={1}
                  max={deathModal.quantity}
                  className="input font-mono"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="death-notes" className="label">Notes (optional)</label>
                <textarea
                  id="death-notes"
                  value={deathNotes}
                  onChange={(e) => setDeathNotes(e.target.value)}
                  placeholder="e.g., Cause of death, observations…"
                  rows={2}
                  className="input"
                />
              </div>
            </div>
            <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end gap-2">
              <button
                onClick={() => {
                  setDeathModal(null);
                  setDeathQuantity(1);
                  setDeathNotes('');
                }}
                className="btn-ghost"
              >
                Cancel
              </button>
              <button onClick={handleMarkDeceased} className="btn-danger">
                Record Loss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </ModalPortal>
  );
}
