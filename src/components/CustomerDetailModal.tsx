import type { Owner, Fish } from '../types';
import { useApp } from '../context/AppContext';
import { ModalPortal } from './ModalPortal';
import { calculateQTPrice } from '../types';
import { formatDate } from '../utils/ttm';

interface CustomerDetailModalProps {
  owner: Owner;
  onClose: () => void;
}

function fishLabel(fish: Fish) {
  return `${fish.species}${fish.quantity > 1 ? ` ×${fish.quantity}` : ''}`;
}

export function CustomerDetailModal({ owner, onClose }: CustomerDetailModalProps) {
  const { state } = useApp();

  const fish = state.fish.filter((f) => f.ownerId === owner.id);
  const active = fish.filter((f) => f.status === 'alive');
  const pickedUp = fish
    .filter((f) => f.status === 'pickedUp')
    .sort((a, b) => (b.pickedUpDate ? new Date(b.pickedUpDate).getTime() : 0) - (a.pickedUpDate ? new Date(a.pickedUpDate).getTime() : 0));
  const sold = fish.filter((f) => f.status === 'sold');
  const losses = state.mortalityLog.filter((log) => log.ownerId === owner.id);

  const inSession = (fishId: string) =>
    state.sessions.find((s) => s.status === 'active' && s.fishIds.includes(fishId));

  const value = (f: Fish) => {
    const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
    return qt !== null ? qt * f.quantity : 0;
  };
  const owed = fish
    .filter((f) => (f.status === 'alive' || f.status === 'pickedUp') && !f.isPaid)
    .reduce((sum, f) => sum + value(f), 0);
  const paid = fish
    .filter((f) => (f.status === 'alive' || f.status === 'pickedUp') && f.isPaid)
    .reduce((sum, f) => sum + value(f), 0);

  const statusBadge = (f: Fish) => {
    const session = inSession(f.id);
    if (session) return <span className="badge bg-lagoon-100 text-lagoon-700">In QT</span>;
    if (f.holdingSince) return <span className="badge bg-abyss-100 text-abyss-700">Holding</span>;
    return <span className="badge bg-kelp-100 text-kelp-700">Active</span>;
  };

  const section = (title: string, items: Fish[], detail: (f: Fish) => React.ReactNode) =>
    items.length > 0 && (
      <div>
        <div className="flex items-center gap-3 mb-2">
          <h4 className="text-xs font-bold uppercase tracking-[0.1em] text-abyss-900/45">{title}</h4>
          <div className="flex-1 h-px bg-abyss-900/10" />
        </div>
        <div className="card overflow-hidden divide-y divide-abyss-900/6">
          {items.map((f) => (
            <div key={f.id} className="px-3 py-2.5 flex items-center justify-between gap-2 text-sm">
              <div className="min-w-0">
                <span className="font-semibold text-abyss-900">{fishLabel(f)}</span>
                {detail(f)}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {value(f) > 0 && (
                  <span className="font-mono text-xs text-abyss-900/60">${value(f).toFixed(2)}</span>
                )}
                {!f.isPaid && (f.status === 'alive' || f.status === 'pickedUp') && value(f) > 0 && (
                  <span className="badge bg-sand-100 text-sand-700">Unpaid</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <ModalPortal>
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 text-white shrink-0" style={{ backgroundColor: owner.color }}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white/25 flex items-center justify-center font-bold text-lg shrink-0">
                {owner.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold truncate">{owner.name}</h3>
                <p className="text-sm opacity-85">
                  {[owner.phone, owner.email].filter(Boolean).join(' · ') || 'No contact details on file'}
                </p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Close customer details" className="text-white/80 hover:text-white p-1 cursor-pointer shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* Money summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="card px-4 py-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Owes</div>
              <div className={`font-mono text-2xl font-semibold ${owed > 0 ? 'text-sand-600' : 'text-kelp-600'}`}>
                ${owed.toFixed(2)}
              </div>
            </div>
            <div className="card px-4 py-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Paid</div>
              <div className="font-mono text-2xl font-semibold text-kelp-600">${paid.toFixed(2)}</div>
            </div>
          </div>

          {owner.notes && (
            <div className="card border-sand-200 bg-sand-50 px-4 py-3 text-sm text-sand-700">
              {owner.notes}
            </div>
          )}

          {fish.length === 0 && losses.length === 0 && (
            <div className="text-center py-8 text-sm text-abyss-900/50 border border-dashed border-abyss-900/15 rounded-xl">
              No fish on record for this customer yet.
            </div>
          )}

          {section('Current fish', active, (f) => (
            <span className="ml-2">{statusBadge(f)}</span>
          ))}

          {section('Picked up', pickedUp, (f) => (
            <span className="ml-2 text-xs text-abyss-900/50">
              {f.pickedUpDate && formatDate(new Date(f.pickedUpDate))}
            </span>
          ))}

          {section('Sold', sold, (f) => (
            <span className="ml-2 text-xs text-abyss-900/50">
              {f.soldDate && formatDate(new Date(f.soldDate))}
            </span>
          ))}

          {losses.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.1em] text-abyss-900/45">Losses</h4>
                <div className="flex-1 h-px bg-abyss-900/10" />
              </div>
              <div className="card overflow-hidden divide-y divide-abyss-900/6">
                {losses.map((log) => (
                  <div key={log.id} className="px-3 py-2.5 flex items-center justify-between gap-2 text-sm">
                    <span className="text-abyss-900">
                      {log.species}{log.quantity > 1 && ` ×${log.quantity}`}
                      {log.notes && <span className="text-abyss-900/45 text-xs ml-2 italic">{log.notes}</span>}
                    </span>
                    <span className="text-xs text-abyss-900/40 font-mono shrink-0">{formatDate(new Date(log.date))}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end shrink-0">
          <button onClick={onClose} className="btn-outline">Close</button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
