import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import type { Owner } from '../types';
import { DEFAULT_OWNER_COLORS, calculateQTPrice } from '../types';
import { generateId } from '../utils/ttm';
import { CustomerDetailModal } from './CustomerDetailModal';

export function OwnerManager() {
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const isManager = user?.role === 'manager' || user?.role === 'admin';
  const [showForm, setShowForm] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Owner | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(DEFAULT_OWNER_COLORS[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [ownerNotes, setOwnerNotes] = useState('');
  const [viewingOwner, setViewingOwner] = useState<Owner | null>(null);

  const resetForm = () => {
    setName('');
    setColor(DEFAULT_OWNER_COLORS[state.owners.length % DEFAULT_OWNER_COLORS.length]);
    setPhone('');
    setEmail('');
    setOwnerNotes('');
    setEditingOwner(null);
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const contact = {
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      notes: ownerNotes.trim() || undefined,
    };
    if (editingOwner) {
      dispatch({
        type: 'UPDATE_OWNER',
        payload: { ...editingOwner, name: name.trim(), color, ...contact },
      });
      toast(`Updated ${name.trim()}`);
    } else {
      dispatch({
        type: 'ADD_OWNER',
        payload: { id: generateId(), name: name.trim(), color, ...contact },
      });
      toast(`Added owner ${name.trim()}`);
    }
    resetForm();
  };

  const handleEdit = (owner: Owner) => {
    setEditingOwner(owner);
    setName(owner.name);
    setColor(owner.color);
    setPhone(owner.phone || '');
    setEmail(owner.email || '');
    setOwnerNotes(owner.notes || '');
    setShowForm(true);
  };

  const handleDelete = (owner: Owner) => {
    const ownerFish = state.fish.filter((f) => f.ownerId === owner.id);
    if (ownerFish.length > 0) {
      toast(`Cannot delete ${owner.name} — they have ${ownerFish.length} fish assigned`, 'error');
      return;
    }
    if (confirm(`Delete owner "${owner.name}"?`)) {
      dispatch({ type: 'DELETE_OWNER', payload: owner.id });
      toast(`Deleted ${owner.name}`, 'info');
    }
  };

  const getOwnerStats = (ownerId: string) => {
    const fish = state.fish.filter((f) => f.ownerId === ownerId);
    const active = fish.filter((f) => f.status === 'alive');
    const activeQty = active.reduce((s, f) => s + f.quantity, 0);
    const owed = active.reduce((sum, f) => {
      if (f.isPaid) return sum;
      const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
      return sum + (qt !== null ? qt * f.quantity : 0);
    }, 0);
    return { activeQty, owed };
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="flex justify-between items-center gap-3 mb-4 animate-rise">
        <div>
          <h2 className="text-2xl font-bold text-abyss-900 tracking-tight">Fish Owners</h2>
          <p className="text-abyss-900/50 text-sm">People whose fish pass through quarantine</p>
        </div>
        {isManager && (
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="btn-primary"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Owner
          </button>
        )}
      </div>

      {!isManager && (
        <div className="card border-sand-200 bg-sand-50 p-3 mb-4 text-sm text-sand-700">
          Owner records can only be changed by a manager or administrator.
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="card p-4 sm:p-6 mb-4 animate-rise">
          <h3 className="font-display text-lg font-bold mb-4 text-abyss-900">
            {editingOwner ? 'Edit Owner' : 'Add New Owner'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="owner-name" className="label">Name *</label>
              <input
                id="owner-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., John Smith"
                className="input"
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="owner-phone" className="label">Phone</label>
                <input
                  id="owner-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional"
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="owner-email" className="label">Email</label>
                <input
                  id="owner-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional"
                  className="input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="owner-notes" className="label">Notes</label>
              <textarea
                id="owner-notes"
                value={ownerNotes}
                onChange={(e) => setOwnerNotes(e.target.value)}
                placeholder="Preferences, pickup habits, etc…"
                rows={2}
                className="input"
              />
            </div>

            <div>
              <span className="label">Color</span>
              <div className="flex flex-wrap gap-2">
                {DEFAULT_OWNER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                      color === c ? 'border-abyss-900 scale-110' : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <label htmlFor="owner-color" className="text-sm text-abyss-900/60">Custom:</label>
                <input
                  id="owner-color"
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn-primary">
                {editingOwner ? 'Save Changes' : 'Add Owner'}
              </button>
              <button type="button" onClick={resetForm} className="btn-ghost">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Owners List */}
      {state.owners.length === 0 ? (
        <div className="text-center py-12 card border-dashed animate-rise">
          <svg className="w-14 h-14 mx-auto text-abyss-900/15 mb-3" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
          <h3 className="font-display text-lg font-bold text-abyss-800 mb-1">No Owners Yet</h3>
          <p className="text-abyss-900/50 mb-4 text-sm">
            Add fish owners to keep track of whose fish are in quarantine.
          </p>
          {isManager && (
            <button onClick={() => setShowForm(true)} className="btn-primary">
              Add First Owner
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.owners.map((owner, i) => {
            const stats = getOwnerStats(owner.id);
            return (
              <div
                key={owner.id}
                className="card p-4 flex items-center justify-between animate-rise"
                style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
              >
                <button
                  onClick={() => setViewingOwner(owner)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                  title="View customer details"
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
                    style={{ backgroundColor: owner.color }}
                  >
                    {owner.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-abyss-900 truncate group-hover:text-lagoon-700 transition-colors">{owner.name}</div>
                    <div className="text-xs text-abyss-900/50">
                      {stats.activeQty} active fish
                      {stats.owed > 0 && (
                        <span className="text-sand-600 font-semibold"> · owes <span className="font-mono">${stats.owed.toFixed(0)}</span></span>
                      )}
                    </div>
                  </div>
                </button>
                {isManager && (
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => handleEdit(owner)}
                      className="icon-btn hover:text-lagoon-700 hover:bg-lagoon-50"
                      title="Edit"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDelete(owner)}
                      className="icon-btn hover:text-coral-600 hover:bg-coral-50"
                      title="Delete"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewingOwner && (
        <CustomerDetailModal
          owner={state.owners.find((o) => o.id === viewingOwner.id) ?? viewingOwner}
          onClose={() => setViewingOwner(null)}
        />
      )}
    </div>
  );
}
