import { useMemo, useState, type FormEvent } from 'react';
import type { Fish, TransferChecklist, TransferMovement, TTMSession } from '../types';
import { ModalPortal } from './ModalPortal';

interface CompletionPayload {
  sessionId: string;
  transferId: string;
  actualStartDate: Date;
  movements: TransferMovement[];
  checklist: TransferChecklist;
  notes?: string;
}

interface TransferCompletionModalProps {
  session: TTMSession;
  transferId: string;
  fish: Fish[];
  onSubmit: (payload: CompletionPayload) => void;
  onClose: () => void;
}

function localDateTimeValue(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function TransferCompletionModal({ session, transferId, fish, onSubmit, onClose }: TransferCompletionModalProps) {
  const initialDestinations = useMemo(() => Object.fromEntries(fish.map((item) => [item.id, ''])), [fish]);
  const [destinations, setDestinations] = useState<Record<string, string>>(initialDestinations);
  const [actualStart, setActualStart] = useState(() => localDateTimeValue(new Date()));
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<TransferChecklist>({
    destinationReady: false,
    parametersMatched: false,
    equipmentReady: false,
  });

  const currentTub = (fishId: string) => session.tubs.find((tub) => tub.fishIds.includes(fishId));
  const ready = fish.length > 0 &&
    fish.every((item) => currentTub(item.id) && destinations[item.id]) &&
    Object.values(checklist).every(Boolean);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    onSubmit({
      sessionId: session.id,
      transferId,
      actualStartDate: new Date(actualStart),
      movements: fish.map((item) => ({
        fishId: item.id,
        sourceTubId: currentTub(item.id)!.id,
        destinationTubId: destinations[item.id],
      })),
      checklist,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop z-70" role="dialog" aria-modal="true" aria-labelledby="complete-transfer-title">
      <div className="modal-panel max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 bg-kelp-600 text-white">
          <h3 id="complete-transfer-title" className="font-display text-lg font-bold">Perform transfer</h3>
          <p className="text-sm text-kelp-100/90">Record each source-to-destination movement.</p>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div>
            <label htmlFor="transfer-actual-start" className="label">Actual start date and time</label>
            <input
              id="transfer-actual-start"
              type="datetime-local"
              value={actualStart}
              onChange={(event) => setActualStart(event.target.value)}
              required
              className="input"
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="font-display font-bold text-abyss-900">Fish movements</legend>
            {fish.map((item) => {
              const source = currentTub(item.id);
              return (
                <div key={item.id} className="border border-abyss-900/10 bg-white rounded-xl p-3">
                  <div className="font-semibold text-sm text-abyss-900">{item.species}{item.quantity > 1 ? ` × ${item.quantity}` : ''}</div>
                  <div className="text-xs text-abyss-900/50 mb-2">Source: {source?.name || 'Unassigned'}</div>
                  <label htmlFor={`destination-${item.id}`} className="label">Destination for {item.species}</label>
                  <select
                    id={`destination-${item.id}`}
                    value={destinations[item.id]}
                    onChange={(event) => setDestinations((current) => ({ ...current, [item.id]: event.target.value }))}
                    required
                    className="input"
                  >
                    <option value="">Select clean destination…</option>
                    {session.tubs.filter((tub) => tub.id !== source?.id).map((tub) => (
                      <option key={tub.id} value={tub.id}>{tub.name}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </fieldset>

          <fieldset className="space-y-2 bg-lagoon-50 border border-lagoon-200 rounded-xl p-3">
            <legend className="font-display font-bold text-abyss-900 px-1">Required preparation checks</legend>
            {([
              ['destinationReady', 'Destination tub is clean and ready'],
              ['parametersMatched', 'Water parameters are matched'],
              ['equipmentReady', 'Dedicated equipment is ready'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-start gap-2 text-sm text-abyss-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checklist[key]}
                  onChange={(event) => setChecklist((current) => ({ ...current, [key]: event.target.checked }))}
                  className="mt-0.5 w-5 h-5 accent-lagoon-600"
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <div>
            <label htmlFor="transfer-notes" className="label">Notes or deviations</label>
            <textarea id="transfer-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} className="input" />
          </div>

          <div className="flex justify-end gap-2 border-t border-abyss-900/8 pt-4">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" disabled={!ready} className="btn-primary">Complete transfer</button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}
