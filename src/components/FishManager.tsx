import { useState, useRef, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import type { Fish, FishSpecies } from '../types';
import { calculateQTPrice, DEFAULT_WATER_LABOUR_COST, DEFAULT_MARKUP_PERCENT } from '../types';
import { generateId } from '../utils/ttm';
import { FISH_SPECIES as DEFAULT_FISH_SPECIES, FISH_CATEGORIES } from '../data/fishSpecies';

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

export function FishManager() {
  const { state, dispatch } = useApp();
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
  const [speciesResults, setSpeciesResults] = useState<CombinedSpeciesInfo[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const speciesInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Combine user database species with defaults (user database takes priority)
  const allSpecies = useMemo((): CombinedSpeciesInfo[] => {
    const userSpeciesMap = new Map<string, FishSpecies>();
    state.fishSpecies.forEach((s) => userSpeciesMap.set(s.name.toLowerCase(), s));

    // Start with user database species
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

    // Add default species that aren't in user database
    DEFAULT_FISH_SPECIES.forEach((s) => {
      if (!userSpeciesMap.has(s.name.toLowerCase())) {
        combined.push({
          name: s.name,
          category: s.category,
          difficulty: s.difficulty,
          notes: s.notes,
          retailPrice: undefined,
          costPrice: undefined,
          waterLabourCost: undefined,
          markupPercent: undefined,
          fromUserDatabase: false,
        });
      }
    });

    return combined.sort((a, b) => a.name.localeCompare(b.name));
  }, [state.fishSpecies]);

  // Get all unique categories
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

  // Search species when typing
  useEffect(() => {
    let results: CombinedSpeciesInfo[];
    if (species.length > 0) {
      const query = species.toLowerCase();
      results = allSpecies.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.category.toLowerCase().includes(query)
      );
    } else if (selectedCategory) {
      results = allSpecies.filter((s) => s.category === selectedCategory);
    } else {
      results = allSpecies;
    }
    setSpeciesResults(results.slice(0, 15));
  }, [species, selectedCategory, allSpecies]);

  const resetForm = () => {
    setSpecies('');
    setQuantity(1);
    setOwnerId(state.owners[0]?.id || '');
    setNotes('');
    setEditingFish(null);
    setShowForm(false);
    setSelectedCategory('');
    // Reset pricing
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
      if (fishInfo.retailPrice !== undefined) {
        setRetailPrice(fishInfo.retailPrice.toString());
      }
      if (fishInfo.costPrice !== undefined) {
        setCostPrice(fishInfo.costPrice.toString());
      }
      if (fishInfo.waterLabourCost !== undefined) {
        setWaterLabourCost(fishInfo.waterLabourCost.toString());
      }
      if (fishInfo.markupPercent !== undefined) {
        setMarkupPercent(fishInfo.markupPercent.toString());
      }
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
        },
      });
    }
    resetForm();
  };

  const handleEdit = (fish: Fish) => {
    setEditingFish(fish);
    setSpecies(fish.species);
    setQuantity(fish.quantity);
    setOwnerId(fish.ownerId);
    setNotes(fish.notes || '');
    // Load pricing
    setRetailPrice(fish.pricing?.retailPrice?.toString() || '');
    setCostPrice(fish.pricing?.costPrice?.toString() || '');
    setWaterLabourCost((fish.pricing?.waterLabourCost ?? DEFAULT_WATER_LABOUR_COST).toString());
    setMarkupPercent((fish.pricing?.markupPercent ?? DEFAULT_MARKUP_PERCENT).toString());
    setIsPaid(fish.isPaid || false);
    setShowForm(true);
  };

  const handleDelete = (fish: Fish) => {
    const inSession = state.sessions.some(
      (s) => s.status === 'active' && s.fishIds.includes(fish.id)
    );
    if (inSession) {
      alert('Cannot delete fish that is in an active quarantine session.');
      return;
    }
    if (confirm(`Delete "${fish.species}"?`)) {
      dispatch({ type: 'DELETE_FISH', payload: fish.id });
    }
  };

  const getSessionStatus = (fishId: string) => {
    const session = state.sessions.find(
      (s) => s.status === 'active' && s.fishIds.includes(fishId)
    );
    if (session) {
      return { inSession: true, sessionName: session.name };
    }
    return { inSession: false, sessionName: null };
  };

  // Filter to only show alive fish, group by owner
  const aliveFish = state.fish.filter((f) => f.status === 'alive');
  const fishByOwner = aliveFish.reduce((acc, fish) => {
    const owner = state.owners.find((o) => o.id === fish.ownerId);
    const key = owner?.id || 'unknown';
    if (!acc[key]) {
      acc[key] = { owner, fish: [] };
    }
    acc[key].fish.push(fish);
    return acc;
  }, {} as Record<string, { owner: typeof state.owners[0] | undefined; fish: Fish[] }>);

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-4 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 sm:mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Fish</h2>
          <p className="text-gray-500 text-sm sm:text-base">Manage fish for quarantine</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setOwnerId(state.owners[0]?.id || '');
            setShowForm(true);
          }}
          disabled={state.owners.length === 0}
          className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-lg font-medium hover:bg-green-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Fish
        </button>
      </div>

      {state.owners.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4 sm:mb-6">
          <p className="text-yellow-800 text-sm sm:text-base">
            Please add at least one owner before adding fish.
          </p>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-4 sm:mb-6">
          <h3 className="text-lg font-semibold mb-4">
            {editingFish ? 'Edit Fish' : 'Add New Fish'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Species Search */}
            <div className="relative" ref={dropdownRef}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Species *
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <input
                    ref={speciesInputRef}
                    type="text"
                    value={species}
                    onChange={(e) => {
                      setSpecies(e.target.value);
                      setShowSpeciesDropdown(true);
                    }}
                    onFocus={() => setShowSpeciesDropdown(true)}
                    placeholder="Type to search or select from list..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  {showSpeciesDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                      {/* Category filter */}
                      <div className="p-2 border-b bg-gray-50 sticky top-0">
                        <select
                          value={selectedCategory}
                          onChange={(e) => {
                            setSelectedCategory(e.target.value);
                            setSpecies('');
                          }}
                          className="w-full text-sm border rounded px-2 py-1"
                        >
                          <option value="">All Categories</option>
                          {allCategories.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      {speciesResults.length === 0 ? (
                        <div className="p-3 text-gray-500 text-sm">
                          No matches. Type custom name or select a category.
                        </div>
                      ) : (
                        speciesResults.map((fishInfo) => (
                          <button
                            key={fishInfo.name}
                            type="button"
                            onClick={() => handleSpeciesSelect(fishInfo)}
                            className={`w-full text-left px-3 py-2 hover:bg-blue-50 flex justify-between items-center gap-2 ${
                              fishInfo.fromUserDatabase ? 'bg-green-50/50' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm">{fishInfo.name}</span>
                                {fishInfo.fromUserDatabase && fishInfo.retailPrice && (
                                  <span className="text-xs text-green-600 font-medium">
                                    ${fishInfo.retailPrice.toFixed(0)}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-gray-500 flex items-center gap-1">
                                {fishInfo.category}
                                {fishInfo.fromUserDatabase && (
                                  <span className="text-green-600">• In Database</span>
                                )}
                              </div>
                            </div>
                            <span className={`text-xs px-2 py-0.5 rounded shrink-0 ${
                              fishInfo.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                              fishInfo.difficulty === 'moderate' ? 'bg-yellow-100 text-yellow-700' :
                              fishInfo.difficulty === 'difficult' ? 'bg-orange-100 text-orange-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {fishInfo.difficulty}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  min={1}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Owner *
                </label>
                <select
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select...</option>
                  {state.owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes / Special Handling
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special requirements, feeding notes, etc..."
                rows={2}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            {/* Pricing Section */}
            <div className="border-t pt-4 mt-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Pricing</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Retail Price ($)
                  </label>
                  <input
                    type="number"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Our Cost ($)
                  </label>
                  <input
                    type="number"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Water & Labour ($)
                  </label>
                  <input
                    type="number"
                    value={waterLabourCost}
                    onChange={(e) => setWaterLabourCost(e.target.value)}
                    step="0.01"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Markup (%)
                  </label>
                  <input
                    type="number"
                    value={markupPercent}
                    onChange={(e) => setMarkupPercent(e.target.value)}
                    step="0.1"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* QT'd Price Preview */}
              {retailPrice && (
                <div className="mt-3 p-3 bg-green-50 rounded-lg">
                  <div className="text-sm text-gray-600">QT'd Retail Price:</div>
                  <div className="text-xl font-bold text-green-700">
                    ${((parseFloat(retailPrice) + parseFloat(waterLabourCost || '0')) * (1 + parseFloat(markupPercent || '0') / 100)).toFixed(2)}
                  </div>
                </div>
              )}

              {/* Payment Status */}
              <div className="mt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="w-5 h-5 rounded border-gray-300 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Customer has paid</span>
                </label>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm sm:text-base"
              >
                {editingFish ? 'Save Changes' : 'Add Fish'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm sm:text-base"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fish List */}
      {aliveFish.length === 0 ? (
        <div className="text-center py-8 sm:py-12 bg-gray-50 rounded-lg">
          <svg
            className="w-12 h-12 sm:w-16 sm:h-16 mx-auto text-gray-300 mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h3 className="text-base sm:text-lg font-medium text-gray-600 mb-2">No Fish Yet</h3>
          <p className="text-gray-500 mb-4 text-sm sm:text-base px-4">
            Add fish to start tracking them in quarantine sessions.
          </p>
          {state.owners.length > 0 && (
            <button
              onClick={() => {
                setOwnerId(state.owners[0].id);
                setShowForm(true);
              }}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 text-sm sm:text-base"
            >
              Add First Fish
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {Object.entries(fishByOwner).map(([key, { owner, fish }]) => (
            <div key={key} className="bg-white rounded-lg shadow overflow-hidden">
              <div
                className="px-3 sm:px-4 py-2 sm:py-3 flex items-center gap-2 sm:gap-3"
                style={{ backgroundColor: owner?.color || '#ccc' }}
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm sm:text-base">
                  {owner?.name.charAt(0).toUpperCase() || '?'}
                </div>
                <span className="font-semibold text-white text-sm sm:text-base">
                  {owner?.name || 'Unknown Owner'}
                </span>
                <span className="text-white/80 text-xs sm:text-sm">
                  ({fish.length} fish)
                </span>
              </div>
              <div className="divide-y">
                {fish.map((f) => {
                  const status = getSessionStatus(f.id);
                  const qtPrice = f.pricing ? calculateQTPrice(f.pricing) : null;
                  return (
                    <div
                      key={f.id}
                      className="px-3 sm:px-4 py-2 sm:py-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-gray-800 text-sm sm:text-base">
                            {f.species}
                            {f.quantity > 1 && (
                              <span className="ml-1 text-gray-500">x {f.quantity}</span>
                            )}
                          </span>
                          {f.isPaid ? (
                            <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded font-medium">
                              PAID
                            </span>
                          ) : qtPrice ? (
                            <span className="px-1.5 py-0.5 text-xs bg-red-100 text-red-700 rounded font-medium">
                              UNPAID
                            </span>
                          ) : null}
                        </div>
                        {f.notes && (
                          <div className="text-xs sm:text-sm text-gray-500 truncate">{f.notes}</div>
                        )}
                        {f.pricing?.retailPrice && (
                          <div className="text-xs text-gray-500 mt-0.5">
                            <span className="text-gray-400">Retail:</span> ${f.pricing.retailPrice.toFixed(2)}
                            {qtPrice && (
                              <span className="ml-2">
                                <span className="text-gray-400">QT'd:</span>{' '}
                                <span className="font-semibold text-green-600">${qtPrice.toFixed(2)}</span>
                              </span>
                            )}
                            {f.pricing.costPrice && (
                              <span className="ml-2 text-gray-400">
                                Cost: ${f.pricing.costPrice.toFixed(2)}
                              </span>
                            )}
                          </div>
                        )}
                        {status.inSession && (
                          <div className="text-xs sm:text-sm text-blue-600 truncate">
                            In: {status.sessionName}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 sm:gap-2 shrink-0">
                        {/* Quick toggle payment status */}
                        {f.pricing?.retailPrice && (
                          <button
                            onClick={() => {
                              dispatch({
                                type: 'UPDATE_FISH',
                                payload: { ...f, isPaid: !f.isPaid },
                              });
                            }}
                            className={`p-1.5 sm:p-2 rounded ${
                              f.isPaid
                                ? 'text-green-600 hover:bg-green-50'
                                : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                            }`}
                            title={f.isPaid ? 'Mark as unpaid' : 'Mark as paid'}
                          >
                            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => handleEdit(f)}
                          className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Edit"
                        >
                          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(f)}
                          className="p-1.5 sm:p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                          disabled={status.inSession}
                        >
                          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
