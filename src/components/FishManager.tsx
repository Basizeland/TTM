import { useState, useRef, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { ModalPortal } from './ModalPortal';
import type { Fish, FishSpecies, Owner } from '../types';
import { calculateQTPrice, DEFAULT_WATER_LABOUR_COST, DEFAULT_MARKUP_PERCENT, DEFAULT_OWNER_COLORS } from '../types';
import { generateId, formatDate } from '../utils/ttm';
import { FISH_SPECIES as DEFAULT_FISH_SPECIES, FISH_CATEGORIES } from '../data/fishSpecies';
import { parseFishCsv, fishToCsv, downloadFile, FISH_CSV_TEMPLATE, type ParsedFishRow } from '../utils/csv';
import { FishPhotosModal } from './FishPhotosModal';

// Combined species info type (for both user database and default)
interface CombinedSpeciesInfo {
  name: string;
  category: string;
  difficulty: string;
  notes?: string;
  retailPrice?: number;
  costPrice?: number;
  waterLabourCost?: number;
  markupPercent?: number;
  fromUserDatabase: boolean;
}

type StockView = 'active' | 'sold' | 'pickedUp' | 'lost';
type SortMode = 'newest' | 'name' | 'value';

export function FishManager() {
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const canEdit = user?.role !== 'viewer';
  const isManager = user?.role === 'manager' || user?.role === 'admin';

  const [showForm, setShowForm] = useState(false);
  const [editingFish, setEditingFish] = useState<Fish | null>(null);
  const [species, setSpecies] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [ownerId, setOwnerId] = useState('');
  const [notes, setNotes] = useState('');

  // Pricing fields
  const [retailPrice, setRetailPrice] = useState<string>('');
  const [costPrice, setCostPrice] = useState<string>('');
  const [waterLabourCost, setWaterLabourCost] = useState<string>(DEFAULT_WATER_LABOUR_COST.toString());
  const [markupPercent, setMarkupPercent] = useState<string>(DEFAULT_MARKUP_PERCENT.toString());
  const [isPaid, setIsPaid] = useState(false);

  // Species search
  const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Toolbar state
  const [view, setView] = useState<StockView>('active');
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  // Modals
  const [showImport, setShowImport] = useState(false);
  const [sellingFish, setSellingFish] = useState<Fish | null>(null);
  const [photoFish, setPhotoFish] = useState<Fish | null>(null);

  // Combine user database species with defaults (user database takes priority)
  const allSpecies = useMemo((): CombinedSpeciesInfo[] => {
    const userSpeciesMap = new Map<string, FishSpecies>();
    state.fishSpecies.forEach((s) => userSpeciesMap.set(s.name.toLowerCase(), s));

    const combined: CombinedSpeciesInfo[] = state.fishSpecies.map((s) => ({
      name: s.name,
      category: s.category,
      difficulty: s.difficulty,
      notes: s.notes,
      retailPrice: s.retailPrice,
      costPrice: s.costPrice,
      waterLabourCost: s.waterLabourCost,
      markupPercent: s.markupPercent,
      fromUserDatabase: true,
    }));

    DEFAULT_FISH_SPECIES.forEach((s) => {
      if (!userSpeciesMap.has(s.name.toLowerCase())) {
        combined.push({
          name: s.name,
          category: s.category,
          difficulty: s.difficulty,
          notes: s.notes,
          fromUserDatabase: false,
        });
      }
    });

    return combined.sort((a, b) => a.name.localeCompare(b.name));
  }, [state.fishSpecies]);

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    allSpecies.forEach((s) => cats.add(s.category));
    FISH_CATEGORIES.forEach((c) => cats.add(c));
    return [...cats].sort();
  }, [allSpecies]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSpeciesDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Derive search results without a state-setting effect.
  const speciesResults = useMemo(() => {
    let results: CombinedSpeciesInfo[];
    if (species.length > 0) {
      const query = species.toLowerCase();
      results = allSpecies.filter(
        (item) => item.name.toLowerCase().includes(query) || item.category.toLowerCase().includes(query)
      );
    } else if (selectedCategory) {
      results = allSpecies.filter((item) => item.category === selectedCategory);
    } else {
      results = allSpecies;
    }
    return results.slice(0, 15);
  }, [species, selectedCategory, allSpecies]);

  const resetForm = () => {
    setSpecies('');
    setQuantity(1);
    setOwnerId(state.owners[0]?.id || '');
    setNotes('');
    setEditingFish(null);
    setShowForm(false);
    setSelectedCategory('');
    setRetailPrice('');
    setCostPrice('');
    setWaterLabourCost(DEFAULT_WATER_LABOUR_COST.toString());
    setMarkupPercent(DEFAULT_MARKUP_PERCENT.toString());
    setIsPaid(false);
  };

  const handleSpeciesSelect = (fishInfo: CombinedSpeciesInfo) => {
    setSpecies(fishInfo.name);
    if (fishInfo.notes && !notes) {
      setNotes(fishInfo.notes);
    }
    // Auto-populate pricing from user database if available
    if (fishInfo.fromUserDatabase) {
      if (fishInfo.retailPrice !== undefined) setRetailPrice(fishInfo.retailPrice.toString());
      if (fishInfo.costPrice !== undefined) setCostPrice(fishInfo.costPrice.toString());
      if (fishInfo.waterLabourCost !== undefined) setWaterLabourCost(fishInfo.waterLabourCost.toString());
      if (fishInfo.markupPercent !== undefined) setMarkupPercent(fishInfo.markupPercent.toString());
    }
    setShowSpeciesDropdown(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!species.trim() || !ownerId) return;

    const pricing = {
      retailPrice: retailPrice ? parseFloat(retailPrice) : undefined,
      costPrice: costPrice ? parseFloat(costPrice) : undefined,
      waterLabourCost: parseFloat(waterLabourCost) || DEFAULT_WATER_LABOUR_COST,
      markupPercent: parseFloat(markupPercent) || DEFAULT_MARKUP_PERCENT,
    };

    if (editingFish) {
      dispatch({
        type: 'UPDATE_FISH',
        payload: {
          ...editingFish,
          species: species.trim(),
          quantity,
          ownerId,
          notes: notes.trim() || undefined,
          pricing,
          isPaid,
        },
      });
      toast(`Updated ${species.trim()}`);
    } else {
      dispatch({
        type: 'ADD_FISH',
        payload: {
          id: generateId(),
          species: species.trim(),
          quantity,
          ownerId,
          notes: notes.trim() || undefined,
          status: 'alive',
          pricing,
          isPaid,
          addedDate: new Date(),
        },
      });
      toast(`Added ${species.trim()}${quantity > 1 ? ` ×${quantity}` : ''}`);
    }
    resetForm();
  };

  const handleEdit = (fish: Fish) => {
    setEditingFish(fish);
    setSpecies(fish.species);
    setQuantity(fish.quantity);
    setOwnerId(fish.ownerId);
    setNotes(fish.notes || '');
    setRetailPrice(fish.pricing?.retailPrice?.toString() || '');
    setCostPrice(fish.pricing?.costPrice?.toString() || '');
    setWaterLabourCost((fish.pricing?.waterLabourCost ?? DEFAULT_WATER_LABOUR_COST).toString());
    setMarkupPercent((fish.pricing?.markupPercent ?? DEFAULT_MARKUP_PERCENT).toString());
    setIsPaid(fish.isPaid || false);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (fish: Fish) => {
    const hasHistory = state.sessions.some((s) => s.fishIds.includes(fish.id)) ||
      state.mortalityLog.some((log) => log.fishId === fish.id);
    if (hasHistory) {
      toast('Fish with quarantine history cannot be deleted', 'error');
      return;
    }
    if (confirm(`Delete "${fish.species}"?`)) {
      dispatch({ type: 'DELETE_FISH', payload: fish.id });
      toast(`Deleted ${fish.species}`, 'info');
    }
  };

  const getSessionStatus = (fishId: string) => {
    const session = state.sessions.find(
      (s) => s.status === 'active' && s.fishIds.includes(fishId)
    );
    return session ? { inSession: true, sessionName: session.name } : { inSession: false, sessionName: null };
  };

  const handleExportCsv = () => {
    const csv = fishToCsv(state.fish, state.owners);
    downloadFile(`ttm-fish-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
    toast(`Exported ${state.fish.length} fish entries to CSV`);
  };

  // ---- Filtering & sorting ----

  const matchesToolbar = (f: Fish) => {
    if (ownerFilter && f.ownerId !== ownerFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const owner = state.owners.find((o) => o.id === f.ownerId);
      if (
        !f.species.toLowerCase().includes(q) &&
        !(f.notes || '').toLowerCase().includes(q) &&
        !(owner?.name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  };

  const sortFish = (list: Fish[]) => {
    const value = (f: Fish) => {
      const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
      return (qt ?? 0) * f.quantity;
    };
    const added = (f: Fish) => (f.addedDate ? new Date(f.addedDate).getTime() : 0);
    return [...list].sort((a, b) => {
      if (sortMode === 'name') return a.species.localeCompare(b.species);
      if (sortMode === 'value') return value(b) - value(a);
      return added(b) - added(a);
    });
  };

  const aliveFish = sortFish(state.fish.filter((f) => f.status === 'alive' && matchesToolbar(f)));
  const soldFish = state.fish
    .filter((f) => f.status === 'sold' && matchesToolbar(f))
    .sort((a, b) => (b.soldDate ? new Date(b.soldDate).getTime() : 0) - (a.soldDate ? new Date(a.soldDate).getTime() : 0));
  const pickedUpFish = state.fish
    .filter((f) => f.status === 'pickedUp' && matchesToolbar(f))
    .sort((a, b) => (b.pickedUpDate ? new Date(b.pickedUpDate).getTime() : 0) - (a.pickedUpDate ? new Date(a.pickedUpDate).getTime() : 0));
  const lostLog = [...state.mortalityLog]
    .filter((log) => {
      if (ownerFilter && log.ownerId !== ownerFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const owner = state.owners.find((o) => o.id === log.ownerId);
        return (
          log.species.toLowerCase().includes(q) ||
          (log.notes || '').toLowerCase().includes(q) ||
          (owner?.name || '').toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const fishByOwner = aliveFish.reduce((acc, fish) => {
    const owner = state.owners.find((o) => o.id === fish.ownerId);
    const key = owner?.id || 'unknown';
    if (!acc[key]) {
      acc[key] = { owner, fish: [] };
    }
    acc[key].fish.push(fish);
    return acc;
  }, {} as Record<string, { owner: Owner | undefined; fish: Fish[] }>);

  // ---- Money summary (all fish, ignoring toolbar filters) ----
  const summary = useMemo(() => {
    let outstanding = 0;
    let collected = 0;
    let soldRevenue = 0;
    state.fish.forEach((f) => {
      const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
      // Picked-up fish still count toward money owed/collected
      if ((f.status === 'alive' || f.status === 'pickedUp') && qt !== null) {
        if (f.isPaid) collected += qt * f.quantity;
        else outstanding += qt * f.quantity;
      }
      if (f.status === 'sold') {
        const price = f.soldPrice ?? qt ?? 0;
        soldRevenue += price * f.quantity;
      }
    });
    const aliveQty = state.fish.filter((f) => f.status === 'alive').reduce((s, f) => s + f.quantity, 0);
    const soldQty = state.fish.filter((f) => f.status === 'sold').reduce((s, f) => s + f.quantity, 0);
    const pickedQty = state.fish.filter((f) => f.status === 'pickedUp').reduce((s, f) => s + f.quantity, 0);
    const lostQty = state.mortalityLog.reduce((s, l) => s + l.quantity, 0);
    return { outstanding, collected, soldRevenue, aliveQty, soldQty, pickedQty, lostQty };
  }, [state.fish, state.mortalityLog]);

  const viewTabs: { id: StockView; label: string; count: number }[] = [
    { id: 'active', label: 'Active', count: summary.aliveQty },
    { id: 'sold', label: 'Sold', count: summary.soldQty },
    { id: 'pickedUp', label: 'Picked up', count: summary.pickedQty },
    { id: 'lost', label: 'Lost', count: summary.lostQty },
  ];

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 animate-rise">
        <div>
          <h2 className="text-2xl font-bold text-abyss-900 tracking-tight">Fish</h2>
          <p className="text-abyss-900/50 text-sm">Track every fish from arrival to sale</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isManager && (
            <button onClick={() => setShowImport(true)} className="btn-outline">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 4v12m0-12L8 8m4-4l4 4" />
              </svg>
              Import CSV
            </button>
          )}
          <button onClick={handleExportCsv} disabled={state.fish.length === 0} className="btn-outline">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 16V4m0 12l-4-4m4 4l4-4" />
            </svg>
            Export
          </button>
          {canEdit && (
            <button
              onClick={() => {
                resetForm();
                setOwnerId(state.owners[0]?.id || '');
                setShowForm(true);
              }}
              disabled={state.owners.length === 0}
              className="btn-primary"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Add Fish
            </button>
          )}
        </div>
      </div>

      {state.owners.length === 0 && (
        <div className="card border-sand-300 bg-sand-50 p-4 mb-4">
          <p className="text-sand-700 text-sm font-medium">
            Add at least one owner (Owners tab) before adding fish.
          </p>
        </div>
      )}

      {/* Money summary */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4 animate-rise" style={{ animationDelay: '40ms' }}>
        <div className="card px-3 sm:px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Outstanding</div>
          <div className="font-mono text-lg sm:text-2xl font-semibold text-sand-600">${summary.outstanding.toFixed(2)}</div>
        </div>
        <div className="card px-3 sm:px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Collected</div>
          <div className="font-mono text-lg sm:text-2xl font-semibold text-kelp-600">${summary.collected.toFixed(2)}</div>
        </div>
        <div className="card px-3 sm:px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Sold revenue</div>
          <div className="font-mono text-lg sm:text-2xl font-semibold text-lagoon-700">${summary.soldRevenue.toFixed(2)}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="card p-3 mb-4 flex flex-col lg:flex-row gap-3 animate-rise" style={{ animationDelay: '80ms' }}>
        <div className="flex rounded-xl bg-abyss-900/6 p-1 self-start">
          {viewTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setView(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                view === t.id ? 'bg-white text-abyss-900 shadow-sm' : 'text-abyss-900/55 hover:text-abyss-900'
              }`}
            >
              {t.label}
              <span className={`ml-1.5 font-mono text-xs ${view === t.id ? 'text-lagoon-600' : 'text-abyss-900/35'}`}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <svg
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-abyss-900/35"
              fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search species, owner or notes…"
              className="input pl-9"
            />
          </div>
          <select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} className="input sm:w-44">
            <option value="">All owners</option>
            {state.owners.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
          {view === 'active' && (
            <select value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)} className="input sm:w-40">
              <option value="newest">Newest first</option>
              <option value="name">By species</option>
              <option value="value">By value</option>
            </select>
          )}
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="card p-4 sm:p-6 mb-4 animate-rise">
          <h3 className="font-display text-lg font-bold mb-4 text-abyss-900">
            {editingFish ? 'Edit Fish' : 'Add New Fish'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Species Search */}
            <div className="relative" ref={dropdownRef}>
              <label className="label" htmlFor="fish-species">Species *</label>
              <input
                id="fish-species"
                type="text"
                value={species}
                onChange={(e) => {
                  setSpecies(e.target.value);
                  setShowSpeciesDropdown(true);
                }}
                onFocus={() => setShowSpeciesDropdown(true)}
                placeholder="Type to search or select from list…"
                className="input"
                required
              />
              {showSpeciesDropdown && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-abyss-900/12 rounded-xl shadow-lift max-h-64 overflow-y-auto">
                  <div className="p-2 border-b border-abyss-900/8 bg-foam sticky top-0">
                    <select
                      value={selectedCategory}
                      onChange={(e) => {
                        setSelectedCategory(e.target.value);
                        setSpecies('');
                      }}
                      className="input py-1 text-sm"
                    >
                      <option value="">All Categories</option>
                      {allCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  {speciesResults.length === 0 ? (
                    <div className="p-3 text-abyss-900/50 text-sm">
                      No matches. Type a custom name or select a category.
                    </div>
                  ) : (
                    speciesResults.map((fishInfo) => (
                      <button
                        key={fishInfo.name}
                        type="button"
                        onClick={() => handleSpeciesSelect(fishInfo)}
                        className={`w-full text-left px-3 py-2 hover:bg-lagoon-50 flex justify-between items-center gap-2 cursor-pointer ${
                          fishInfo.fromUserDatabase ? 'bg-kelp-50/60' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{fishInfo.name}</span>
                            {fishInfo.fromUserDatabase && fishInfo.retailPrice && (
                              <span className="font-mono text-xs text-kelp-600 font-semibold">
                                ${fishInfo.retailPrice.toFixed(0)}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-abyss-900/50 flex items-center gap-1">
                            {fishInfo.category}
                            {fishInfo.fromUserDatabase && (
                              <span className="text-kelp-600">• In Database</span>
                            )}
                          </div>
                        </div>
                        <span className={`badge shrink-0 ${
                          fishInfo.difficulty === 'easy' ? 'bg-kelp-100 text-kelp-700' :
                          fishInfo.difficulty === 'moderate' ? 'bg-sand-100 text-sand-700' :
                          fishInfo.difficulty === 'difficult' ? 'bg-coral-100 text-coral-600' :
                          'bg-coral-200 text-coral-700'
                        }`}>
                          {fishInfo.difficulty}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="fish-quantity">Quantity</label>
                <input
                  id="fish-quantity"
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  min={1}
                  className="input"
                />
              </div>
              <div>
                <label className="label" htmlFor="fish-owner">Owner *</label>
                <select id="fish-owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="input" required>
                  <option value="">Select…</option>
                  {state.owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>{owner.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="fish-notes">Notes / Special Handling</label>
              <textarea
                id="fish-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special requirements, feeding notes, etc…"
                rows={2}
                className="input"
              />
            </div>

            {/* Pricing Section */}
            <div className="border-t border-abyss-900/8 pt-4">
              <h4 className="text-sm font-bold text-abyss-800 mb-3">Pricing</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="fish-retail">Retail Price ($)</label>
                  <input id="fish-retail" type="number" value={retailPrice} onChange={(e) => setRetailPrice(e.target.value)}
                    placeholder="0.00" step="0.01" min="0" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="fish-cost">Our Cost ($)</label>
                  <input id="fish-cost" type="number" value={costPrice} onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="0.00" step="0.01" min="0" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="fish-labour">Water &amp; Labour ($)</label>
                  <input id="fish-labour" type="number" value={waterLabourCost} onChange={(e) => setWaterLabourCost(e.target.value)}
                    step="0.01" min="0" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="fish-markup">Markup (%)</label>
                  <input id="fish-markup" type="number" value={markupPercent} onChange={(e) => setMarkupPercent(e.target.value)}
                    step="0.1" min="0" className="input" />
                </div>
              </div>

              {retailPrice && (
                <div className="mt-3 p-3 bg-kelp-50 border border-kelp-200 rounded-xl">
                  <div className="text-xs font-semibold uppercase tracking-wider text-kelp-700/70">QT'd Retail Price</div>
                  <div className="font-mono text-xl font-bold text-kelp-700">
                    ${((parseFloat(retailPrice) + parseFloat(waterLabourCost || '0')) * (1 + parseFloat(markupPercent || '0') / 100)).toFixed(2)}
                  </div>
                </div>
              )}

              <div className="mt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="w-5 h-5 rounded border-abyss-900/20 accent-kelp-600"
                  />
                  <span className="text-sm font-medium text-abyss-800">Customer has paid</span>
                </label>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn-primary">
                {editingFish ? 'Save Changes' : 'Add Fish'}
              </button>
              <button type="button" onClick={resetForm} className="btn-ghost">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---- ACTIVE VIEW ---- */}
      {view === 'active' && (
        aliveFish.length === 0 ? (
          <EmptyState
            title={search || ownerFilter ? 'No fish match your filters' : 'No Fish Yet'}
            subtitle={search || ownerFilter
              ? 'Try clearing the search or owner filter.'
              : 'Add fish manually or import a CSV to start tracking them.'}
            action={!search && !ownerFilter && canEdit && state.owners.length > 0 ? (
              <button
                onClick={() => {
                  setOwnerId(state.owners[0].id);
                  setShowForm(true);
                }}
                className="btn-primary"
              >
                Add First Fish
              </button>
            ) : undefined}
          />
        ) : (
          <div className="space-y-4">
            {Object.entries(fishByOwner).map(([key, { owner, fish }]) => (
              <div key={key} className="card overflow-hidden animate-rise">
                <div
                  className="px-4 py-2.5 flex items-center gap-3"
                  style={{ backgroundColor: owner?.color || '#8ba3ad' }}
                >
                  <div className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center text-white font-bold text-sm">
                    {owner?.name.charAt(0).toUpperCase() || '?'}
                  </div>
                  <span className="font-display font-bold text-white">{owner?.name || 'Unknown Owner'}</span>
                  <span className="text-white/80 text-xs font-mono">
                    {fish.reduce((s, f) => s + f.quantity, 0)} fish
                  </span>
                </div>
                <div className="divide-y divide-abyss-900/6">
                  {fish.map((f) => {
                    const status = getSessionStatus(f.id);
                    const qtPrice = f.pricing ? calculateQTPrice(f.pricing) : null;
                    const hasHistory = state.sessions.some((s) => s.fishIds.includes(f.id)) ||
                      state.mortalityLog.some((log) => log.fishId === f.id);
                    return (
                      <div key={f.id} className="px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-abyss-900 text-sm sm:text-base">
                              {f.species}
                              {f.quantity > 1 && <span className="ml-1 text-abyss-900/45 font-normal">×{f.quantity}</span>}
                            </span>
                            {status.inSession && (
                              <span className="badge bg-lagoon-100 text-lagoon-700">In QT</span>
                            )}
                            {!status.inSession && f.holdingSince && (
                              <span className="badge bg-abyss-100 text-abyss-700">Holding</span>
                            )}
                            {f.isPaid ? (
                              <span className="badge bg-kelp-100 text-kelp-700">Paid</span>
                            ) : qtPrice ? (
                              <span className="badge bg-sand-100 text-sand-700">Unpaid</span>
                            ) : null}
                          </div>
                          {f.notes && <div className="text-xs sm:text-sm text-abyss-900/50 truncate">{f.notes}</div>}
                          <div className="text-xs text-abyss-900/50 mt-0.5 flex flex-wrap gap-x-3">
                            {f.pricing?.retailPrice !== undefined && (
                              <span>Retail <span className="font-mono">${f.pricing.retailPrice.toFixed(2)}</span></span>
                            )}
                            {qtPrice !== null && (
                              <span>QT'd <span className="font-mono font-semibold text-kelp-600">${qtPrice.toFixed(2)}</span></span>
                            )}
                            {f.pricing?.costPrice !== undefined && (
                              <span>Cost <span className="font-mono">${f.pricing.costPrice.toFixed(2)}</span></span>
                            )}
                            {f.addedDate && <span>Added {formatDate(new Date(f.addedDate))}</span>}
                          </div>
                          {status.inSession && (
                            <div className="text-xs text-lagoon-700 truncate mt-0.5">Session: {status.sessionName}</div>
                          )}
                        </div>
                        {canEdit && (
                          <div className="flex gap-0.5 sm:gap-1 shrink-0">
                            {qtPrice !== null && (
                              <button
                                onClick={() => {
                                  dispatch({ type: 'TOGGLE_FISH_PAID', payload: f.id });
                                  toast(f.isPaid ? `Marked ${f.species} as unpaid` : `Payment recorded for ${f.species}`, f.isPaid ? 'info' : 'success');
                                }}
                                className={`icon-btn ${f.isPaid ? 'text-kelp-600 hover:bg-kelp-50' : 'hover:text-kelp-600 hover:bg-kelp-50'}`}
                                title={f.isPaid ? 'Mark as unpaid' : 'Mark as paid'}
                              >
                                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              </button>
                            )}
                            <button
                              onClick={() => setPhotoFish(f)}
                              className={`icon-btn relative ${f.photos?.length ? 'text-lagoon-600 hover:bg-lagoon-50' : 'hover:text-lagoon-600 hover:bg-lagoon-50'}`}
                              title={f.photos?.length ? `Photos (${f.photos.length})` : 'Add photos'}
                            >
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h1.28a2 2 0 001.7-.95l.87-1.4A2 2 0 0110.55 4h2.9a2 2 0 011.7.95l.87 1.4a2 2 0 001.7.95H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                <circle cx="12" cy="13" r="3.2" />
                              </svg>
                              {(f.photos?.length ?? 0) > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-0.5 rounded-full bg-lagoon-600 text-white text-[9px] font-bold flex items-center justify-center">
                                  {f.photos!.length}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => {
                                if (!confirm(`Mark "${f.species}" as picked up by the customer?`)) return;
                                dispatch({ type: 'MARK_FISH_PICKED_UP', payload: { fishId: f.id, pickedUpDate: new Date() } });
                                toast(`${f.species} marked as picked up`);
                              }}
                              className="icon-btn hover:text-kelp-600 hover:bg-kelp-50"
                              title="Mark as picked up by customer"
                            >
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7l7-4z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => setSellingFish(f)}
                              className="icon-btn hover:text-lagoon-600 hover:bg-lagoon-50"
                              title="Mark as sold"
                            >
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                              </svg>
                            </button>
                            <button onClick={() => handleEdit(f)} className="icon-btn hover:text-lagoon-700 hover:bg-lagoon-50" title="Edit">
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            {isManager && (
                              <button
                                onClick={() => handleDelete(f)}
                                className="icon-btn hover:text-coral-600 hover:bg-coral-50"
                                title={hasHistory ? 'Fish with quarantine history cannot be deleted' : 'Delete'}
                                disabled={hasHistory}
                              >
                                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ---- SOLD VIEW ---- */}
      {view === 'sold' && (
        soldFish.length === 0 ? (
          <EmptyState title="No sold fish yet" subtitle="Fish you mark as sold will be archived here with their sale price." />
        ) : (
          <div className="card overflow-hidden divide-y divide-abyss-900/6 animate-rise">
            {soldFish.map((f) => {
              const owner = state.owners.find((o) => o.id === f.ownerId);
              const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
              const price = f.soldPrice ?? qt;
              return (
                <div key={f.id} className="px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-abyss-900 text-sm sm:text-base">
                        {f.species}
                        {f.quantity > 1 && <span className="ml-1 text-abyss-900/45 font-normal">×{f.quantity}</span>}
                      </span>
                      <span className="badge bg-lagoon-100 text-lagoon-700">Sold</span>
                    </div>
                    <div className="text-xs text-abyss-900/50 mt-0.5 flex flex-wrap gap-x-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: owner?.color || '#ccc' }} />
                        {owner?.name || 'Unknown'}
                      </span>
                      {f.soldDate && <span>Sold {formatDate(new Date(f.soldDate))}</span>}
                      {price !== null && price !== undefined && (
                        <span>
                          <span className="font-mono font-semibold text-kelp-600">${(price * f.quantity).toFixed(2)}</span>
                          {f.quantity > 1 && <span className="text-abyss-900/40"> (${price.toFixed(2)} ea)</span>}
                        </span>
                      )}
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      onClick={() => {
                        dispatch({ type: 'UNMARK_FISH_SOLD', payload: f.id });
                        toast(`${f.species} moved back to active stock`, 'info');
                      }}
                      className="btn-ghost text-xs px-2.5 py-1.5"
                      title="Move back to active stock"
                    >
                      Undo sale
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ---- PICKED UP VIEW ---- */}
      {view === 'pickedUp' && (
        pickedUpFish.length === 0 ? (
          <EmptyState title="No pickups yet" subtitle="Fish collected by their owners are archived here with their pickup date." />
        ) : (
          <div className="card overflow-hidden divide-y divide-abyss-900/6 animate-rise">
            {pickedUpFish.map((f) => {
              const owner = state.owners.find((o) => o.id === f.ownerId);
              const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
              return (
                <div key={f.id} className="px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-abyss-900 text-sm sm:text-base">
                        {f.species}
                        {f.quantity > 1 && <span className="ml-1 text-abyss-900/45 font-normal">×{f.quantity}</span>}
                      </span>
                      <span className="badge bg-kelp-100 text-kelp-700">Picked up</span>
                      {qt !== null && !f.isPaid && (
                        <span className="badge bg-sand-100 text-sand-700">Unpaid</span>
                      )}
                    </div>
                    <div className="text-xs text-abyss-900/50 mt-0.5 flex flex-wrap gap-x-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: owner?.color || '#ccc' }} />
                        {owner?.name || 'Unknown'}
                      </span>
                      {f.pickedUpDate && <span>Picked up {formatDate(new Date(f.pickedUpDate))}</span>}
                      {qt !== null && (
                        <span>QT'd <span className="font-mono font-semibold text-kelp-600">${(qt * f.quantity).toFixed(2)}</span></span>
                      )}
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      {qt !== null && (
                        <button
                          onClick={() => {
                            dispatch({ type: 'TOGGLE_FISH_PAID', payload: f.id });
                            toast(f.isPaid ? `Marked ${f.species} as unpaid` : `Payment recorded for ${f.species}`, f.isPaid ? 'info' : 'success');
                          }}
                          className={`icon-btn ${f.isPaid ? 'text-kelp-600 hover:bg-kelp-50' : 'hover:text-kelp-600 hover:bg-kelp-50'}`}
                          title={f.isPaid ? 'Mark as unpaid' : 'Mark as paid'}
                        >
                          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </button>
                      )}
                      <button
                        onClick={() => {
                          dispatch({ type: 'UNMARK_FISH_PICKED_UP', payload: f.id });
                          toast(`${f.species} moved back to active stock`, 'info');
                        }}
                        className="btn-ghost text-xs px-2.5 py-1.5"
                        title="Move back to active stock"
                      >
                        Undo pickup
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ---- LOST VIEW ---- */}
      {view === 'lost' && (
        lostLog.length === 0 ? (
          <EmptyState title="No losses recorded" subtitle="Deaths logged during quarantine sessions appear here. Long may it stay empty." />
        ) : (
          <div className="card overflow-hidden divide-y divide-abyss-900/6 animate-rise">
            {lostLog.map((log) => {
              const owner = state.owners.find((o) => o.id === log.ownerId);
              const session = state.sessions.find((s) => s.id === log.sessionId);
              return (
                <div key={log.id} className="px-3 sm:px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-abyss-900 text-sm">
                        {log.species}
                        {log.quantity > 1 && <span className="ml-1 text-abyss-900/45 font-normal">×{log.quantity}</span>}
                      </span>
                      <span className="badge bg-coral-100 text-coral-600">Lost</span>
                    </div>
                    <div className="text-xs text-abyss-900/50 mt-0.5 flex flex-wrap gap-x-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: owner?.color || '#ccc' }} />
                        {owner?.name || 'Unknown'}
                      </span>
                      {session && <span>{session.name}</span>}
                      {log.notes && <span className="italic">{log.notes}</span>}
                    </div>
                  </div>
                  <div className="text-xs text-abyss-900/40 font-mono shrink-0">{formatDate(new Date(log.date))}</div>
                </div>
              );
            })}
          </div>
        )
      )}

      {showImport && <ImportCsvModal onClose={() => setShowImport(false)} />}
      {sellingFish && <SellModal fish={sellingFish} onClose={() => setSellingFish(null)} />}
      {photoFish && <FishPhotosModal fish={photoFish} onClose={() => setPhotoFish(null)} />}
    </div>
  );
}

function EmptyState({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="text-center py-10 sm:py-14 card border-dashed animate-rise">
      <svg className="w-12 h-12 mx-auto text-abyss-900/15 mb-3" viewBox="0 0 24 24" fill="currentColor">
        <path d="M4.5 12c2.2-3.4 5.6-5.3 9-5.3 2.3 0 4.2.8 5.7 2.3l-1.9 3 1.9 3c-1.5 1.5-3.4 2.3-5.7 2.3-3.4 0-6.8-1.9-9-5.3z" />
        <path d="M4.5 12 2 9v6l2.5-3z" />
      </svg>
      <h3 className="font-display text-lg font-bold text-abyss-800 mb-1">{title}</h3>
      <p className="text-abyss-900/50 mb-4 text-sm px-4">{subtitle}</p>
      {action}
    </div>
  );
}

// ---- Sell Modal ----

function SellModal({ fish, onClose }: { fish: Fish; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const { toast } = useToast();
  const qtPrice = fish.pricing ? calculateQTPrice(fish.pricing) : null;
  const [price, setPrice] = useState<string>(qtPrice !== null ? qtPrice.toFixed(2) : '');
  const owner = state.owners.find((o) => o.id === fish.ownerId);

  const handleSell = () => {
    const soldPrice = price ? parseFloat(price) : undefined;
    dispatch({
      type: 'MARK_FISH_SOLD',
      payload: { fishId: fish.id, soldDate: new Date(), soldPrice },
    });
    toast(`${fish.species} marked as sold${soldPrice !== undefined ? ` — $${(soldPrice * fish.quantity).toFixed(2)}` : ''}`);
    onClose();
  };

  const total = price ? parseFloat(price) * fish.quantity : null;

  return (
    <ModalPortal>
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 bg-abyss-900 text-white">
          <h3 className="font-display text-lg font-bold">Mark as Sold</h3>
          <p className="text-sm text-lagoon-100/70">
            {fish.species}
            {fish.quantity > 1 && ` ×${fish.quantity}`} · {owner?.name || 'Unknown owner'}
          </p>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="label" htmlFor="sell-price">Sale price per fish ($)</label>
            <input
              id="sell-price"
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              step="0.01"
              min="0"
              placeholder={qtPrice !== null ? qtPrice.toFixed(2) : '0.00'}
              className="input font-mono"
              autoFocus
            />
            {qtPrice !== null && (
              <p className="text-xs text-abyss-900/45 mt-1">
                QT'd price: <span className="font-mono">${qtPrice.toFixed(2)}</span>
              </p>
            )}
          </div>
          {total !== null && Number.isFinite(total) && fish.quantity > 1 && (
            <div className="p-3 bg-kelp-50 border border-kelp-200 rounded-xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-kelp-700/70">Total sale</div>
              <div className="font-mono text-xl font-bold text-kelp-700">${total.toFixed(2)}</div>
            </div>
          )}
          <p className="text-xs text-abyss-900/50">
            Sold fish are removed from any active session, marked paid, and archived under the Sold view.
          </p>
        </div>
        <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end gap-2">
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={handleSell} className="btn-primary">Confirm Sale</button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ---- CSV Import Modal ----

function ImportCsvModal({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useApp();
  const { toast } = useToast();
  const [rows, setRows] = useState<ParsedFishRow[] | null>(null);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    try {
      const text = await file.text();
      const result = parseFishCsv(text);
      setFileErrors(result.errors);
      setRows(result.errors.length > 0 ? null : result.rows);
    } catch {
      setFileErrors(['Could not read file.']);
      setRows(null);
    }
  };

  const validRows = (rows || []).filter((r) => r.errors.length === 0);
  const invalidRows = (rows || []).filter((r) => r.errors.length > 0);

  // Owners that will be auto-created
  const unknownOwners = useMemo(() => {
    const existing = new Set(state.owners.map((o) => o.name.toLowerCase()));
    const names = new Map<string, string>();
    validRows.forEach((r) => {
      const key = r.ownerName.toLowerCase();
      if (!existing.has(key) && !names.has(key)) names.set(key, r.ownerName);
    });
    return [...names.values()];
  }, [validRows, state.owners]);

  const handleImport = () => {
    if (validRows.length === 0) return;

    // Create missing owners
    const ownerByName = new Map<string, Owner>();
    state.owners.forEach((o) => ownerByName.set(o.name.toLowerCase(), o));
    const newOwners: Owner[] = unknownOwners.map((name, i) => {
      const owner: Owner = {
        id: generateId(),
        name,
        color: DEFAULT_OWNER_COLORS[(state.owners.length + i) % DEFAULT_OWNER_COLORS.length],
      };
      ownerByName.set(name.toLowerCase(), owner);
      return owner;
    });

    const speciesDefaults = new Map(state.fishSpecies.map((s) => [s.name.toLowerCase(), s]));

    const fish: Fish[] = validRows.map((r) => {
      const dbSpecies = speciesDefaults.get(r.species.toLowerCase());
      const retail = r.retailPrice ?? dbSpecies?.retailPrice;
      const cost = r.costPrice ?? dbSpecies?.costPrice;
      return {
        id: generateId(),
        species: r.species,
        quantity: r.quantity,
        ownerId: ownerByName.get(r.ownerName.toLowerCase())!.id,
        notes: r.notes,
        status: 'alive',
        pricing: {
          retailPrice: retail,
          costPrice: cost,
          waterLabourCost: dbSpecies?.waterLabourCost ?? DEFAULT_WATER_LABOUR_COST,
          markupPercent: dbSpecies?.markupPercent ?? DEFAULT_MARKUP_PERCENT,
        },
        isPaid: r.isPaid,
        addedDate: new Date(),
      };
    });

    dispatch({ type: 'IMPORT_FISH', payload: { owners: newOwners, fish } });
    toast(`Imported ${fish.length} fish entries${newOwners.length ? ` and ${newOwners.length} new owner(s)` : ''}`);
    onClose();
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 bg-abyss-900 text-white shrink-0">
          <h3 className="font-display text-lg font-bold">Import Fish from CSV</h3>
          <p className="text-sm text-lagoon-100/70">Columns: Species, Quantity, Owner, Retail Price, Cost, Notes, Paid</p>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => fileInputRef.current?.click()} className="btn-primary">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 4v12m0-12L8 8m4-4l4 4" />
              </svg>
              Choose CSV file
            </button>
            <button
              onClick={() => downloadFile('ttm-fish-template.csv', FISH_CSV_TEMPLATE, 'text/csv')}
              className="btn-ghost text-sm"
            >
              Download template
            </button>
            {fileName && <span className="text-sm text-abyss-900/60 font-mono truncate">{fileName}</span>}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {fileErrors.length > 0 && (
            <div className="p-3 bg-coral-50 border border-coral-200 rounded-xl text-sm text-coral-700 space-y-1">
              {fileErrors.map((err, i) => <p key={i}>{err}</p>)}
            </div>
          )}

          {rows && (
            <>
              <div className="flex flex-wrap gap-2 text-sm">
                <span className="badge bg-kelp-100 text-kelp-700 text-xs">{validRows.length} ready</span>
                {invalidRows.length > 0 && (
                  <span className="badge bg-coral-100 text-coral-600 text-xs">{invalidRows.length} skipped</span>
                )}
                {unknownOwners.length > 0 && (
                  <span className="badge bg-sand-100 text-sand-700 text-xs">
                    New owners: {unknownOwners.join(', ')}
                  </span>
                )}
              </div>

              <div className="border border-abyss-900/10 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-abyss-900/4 sticky top-0">
                      <tr className="text-left text-xs uppercase tracking-wider text-abyss-900/50">
                        <th className="px-3 py-2 font-semibold">Species</th>
                        <th className="px-3 py-2 font-semibold text-center">Qty</th>
                        <th className="px-3 py-2 font-semibold">Owner</th>
                        <th className="px-3 py-2 font-semibold text-right">Retail</th>
                        <th className="px-3 py-2 font-semibold text-center">Paid</th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-abyss-900/6">
                      {rows.map((r) => (
                        <tr key={r.line} className={r.errors.length > 0 ? 'bg-coral-50/60' : ''}>
                          <td className="px-3 py-2 font-medium">{r.species || <span className="text-coral-600">—</span>}</td>
                          <td className="px-3 py-2 text-center font-mono">{r.quantity}</td>
                          <td className="px-3 py-2">{r.ownerName || <span className="text-coral-600">—</span>}</td>
                          <td className="px-3 py-2 text-right font-mono">
                            {r.retailPrice !== undefined ? `$${r.retailPrice.toFixed(2)}` : ''}
                          </td>
                          <td className="px-3 py-2 text-center">{r.isPaid ? '✓' : ''}</td>
                          <td className="px-3 py-2 text-xs">
                            {r.errors.length > 0
                              ? <span className="text-coral-600">{r.errors.join('; ')}</span>
                              : <span className="text-kelp-600">OK</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="text-xs text-abyss-900/50">
                Rows with errors are skipped. Missing prices are filled from your species database when the name matches;
                water/labour and markup defaults apply.
              </p>
            </>
          )}

          {!rows && fileErrors.length === 0 && (
            <div className="text-center py-8 text-sm text-abyss-900/50 border border-dashed border-abyss-900/15 rounded-xl">
              Pick a CSV file to preview the import.
              <br />
              A header row is required — download the template to see the expected format.
            </div>
          )}
        </div>

        <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end gap-2 shrink-0">
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={handleImport} disabled={validRows.length === 0} className="btn-primary">
            Import {validRows.length > 0 ? `${validRows.length} entries` : ''}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
