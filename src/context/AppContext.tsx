import { createContext, useContext, useReducer, useEffect, useState, useRef, useCallback, type ReactNode } from 'react';
import type { Owner, Fish, TTMSession, AppState, MortalityLog, FishSpecies } from '../types';

type Action =
  | { type: 'SET_STATE'; payload: AppState }
  | { type: 'ADD_OWNER'; payload: Owner }
  | { type: 'UPDATE_OWNER'; payload: Owner }
  | { type: 'DELETE_OWNER'; payload: string }
  | { type: 'ADD_FISH'; payload: Fish }
  | { type: 'UPDATE_FISH'; payload: Fish }
  | { type: 'DELETE_FISH'; payload: string }
  | { type: 'ADD_SESSION'; payload: TTMSession }
  | { type: 'UPDATE_SESSION'; payload: TTMSession }
  | { type: 'DELETE_SESSION'; payload: string }
  | { type: 'COMPLETE_TRANSFER'; payload: { sessionId: string; transferId: string } }
  | { type: 'ADD_FISH_TO_SESSION'; payload: { sessionId: string; fishId: string } }
  | { type: 'REMOVE_FISH_FROM_SESSION'; payload: { sessionId: string; fishId: string } }
  | { type: 'LOG_MORTALITY'; payload: MortalityLog }
  | { type: 'DELETE_MORTALITY_LOG'; payload: string }
  | { type: 'ADD_FISH_SPECIES'; payload: FishSpecies }
  | { type: 'UPDATE_FISH_SPECIES'; payload: FishSpecies }
  | { type: 'DELETE_FISH_SPECIES'; payload: string };

const initialState: AppState = {
  owners: [],
  fish: [],
  sessions: [],
  mortalityLog: [],
  fishSpecies: [],
};

function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_STATE':
      return action.payload;

    case 'ADD_OWNER':
      return { ...state, owners: [...state.owners, action.payload] };

    case 'UPDATE_OWNER':
      return {
        ...state,
        owners: state.owners.map((o) =>
          o.id === action.payload.id ? action.payload : o
        ),
      };

    case 'DELETE_OWNER':
      return {
        ...state,
        owners: state.owners.filter((o) => o.id !== action.payload),
      };

    case 'ADD_FISH':
      return { ...state, fish: [...state.fish, action.payload] };

    case 'UPDATE_FISH':
      return {
        ...state,
        fish: state.fish.map((f) =>
          f.id === action.payload.id ? action.payload : f
        ),
      };

    case 'DELETE_FISH':
      return {
        ...state,
        fish: state.fish.filter((f) => f.id !== action.payload),
      };

    case 'ADD_SESSION':
      return { ...state, sessions: [...state.sessions, action.payload] };

    case 'UPDATE_SESSION':
      return {
        ...state,
        sessions: state.sessions.map((s) =>
          s.id === action.payload.id ? action.payload : s
        ),
      };

    case 'DELETE_SESSION':
      return {
        ...state,
        sessions: state.sessions.filter((s) => s.id !== action.payload),
      };

    case 'COMPLETE_TRANSFER':
      return {
        ...state,
        sessions: state.sessions.map((session) => {
          if (session.id !== action.payload.sessionId) return session;

          const updatedTransfers = session.transfers.map((transfer) => {
            if (transfer.id !== action.payload.transferId) return transfer;
            return {
              ...transfer,
              status: 'completed' as const,
              completedDate: new Date(),
            };
          });

          const allCompleted = updatedTransfers.every(
            (t) => t.status === 'completed'
          );

          return {
            ...session,
            transfers: updatedTransfers,
            status: allCompleted ? 'completed' : session.status,
          };
        }),
      };

    case 'ADD_FISH_TO_SESSION':
      return {
        ...state,
        sessions: state.sessions.map((session) => {
          if (session.id !== action.payload.sessionId) return session;
          if (session.fishIds.includes(action.payload.fishId)) return session;
          return {
            ...session,
            fishIds: [...session.fishIds, action.payload.fishId],
          };
        }),
      };

    case 'REMOVE_FISH_FROM_SESSION':
      return {
        ...state,
        sessions: state.sessions.map((session) => {
          if (session.id !== action.payload.sessionId) return session;
          return {
            ...session,
            fishIds: session.fishIds.filter((id) => id !== action.payload.fishId),
            tubs: session.tubs.map((tub) => ({
              ...tub,
              fishIds: tub.fishIds.filter((id) => id !== action.payload.fishId),
            })),
          };
        }),
      };

    case 'LOG_MORTALITY':
      return {
        ...state,
        mortalityLog: [...state.mortalityLog, action.payload],
      };

    case 'DELETE_MORTALITY_LOG':
      return {
        ...state,
        mortalityLog: state.mortalityLog.filter((log) => log.id !== action.payload),
      };

    case 'ADD_FISH_SPECIES':
      return { ...state, fishSpecies: [...state.fishSpecies, action.payload] };

    case 'UPDATE_FISH_SPECIES':
      return {
        ...state,
        fishSpecies: state.fishSpecies.map((s) =>
          s.id === action.payload.id ? action.payload : s
        ),
      };

    case 'DELETE_FISH_SPECIES':
      return {
        ...state,
        fishSpecies: state.fishSpecies.filter((s) => s.id !== action.payload),
      };

    default:
      return state;
  }
}

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  isLoading: boolean;
  isSyncing: boolean;
  lastSyncError: string | null;
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// API URL - in production this will be the same origin
const API_URL = import.meta.env.VITE_API_URL || '/api';

// Parse dates in the data
function parseData(data: AppState): AppState {
  return {
    ...initialState,
    ...data,
    sessions: (data.sessions || []).map((session: TTMSession) => ({
      ...session,
      startDate: new Date(session.startDate),
      transfers: session.transfers.map((t) => ({
        ...t,
        scheduledDate: new Date(t.scheduledDate),
        completedDate: t.completedDate ? new Date(t.completedDate) : undefined,
      })),
    })),
    mortalityLog: (data.mortalityLog || []).map((log: MortalityLog) => ({
      ...log,
      date: new Date(log.date),
    })),
    fish: (data.fish || []).map((f: Fish) => ({
      ...f,
      status: f.status || 'alive',
      isPaid: f.isPaid ?? false,
    })),
    fishSpecies: data.fishSpecies || [],
  };
}

// Fetch data from API
async function fetchData(): Promise<AppState> {
  const response = await fetch(`${API_URL}/data`);
  if (!response.ok) {
    throw new Error(`Failed to fetch data: ${response.statusText}`);
  }
  const data = await response.json();
  return parseData(data);
}

// Save data to API
async function saveData(data: AppState): Promise<void> {
  const response = await fetch(`${API_URL}/data`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(`Failed to save data: ${response.statusText}`);
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const isInitialLoad = useRef(true);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load data on mount
  useEffect(() => {
    async function loadInitialData() {
      try {
        const data = await fetchData();
        dispatch({ type: 'SET_STATE', payload: data });
        setLastSyncError(null);
      } catch (error) {
        console.error('Failed to load data from server:', error);
        setLastSyncError(error instanceof Error ? error.message : 'Failed to connect to server');
      } finally {
        setIsLoading(false);
        isInitialLoad.current = false;
      }
    }
    loadInitialData();
  }, []);

  // Save data when state changes (debounced)
  useEffect(() => {
    if (isInitialLoad.current || isLoading) return;

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Debounce saves to avoid too many API calls
    saveTimeoutRef.current = setTimeout(async () => {
      setIsSyncing(true);
      try {
        await saveData(state);
        setLastSyncError(null);
      } catch (error) {
        console.error('Failed to save data:', error);
        setLastSyncError(error instanceof Error ? error.message : 'Failed to save');
      } finally {
        setIsSyncing(false);
      }
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [state, isLoading]);

  // Manual refresh function
  const refresh = useCallback(async () => {
    setIsSyncing(true);
    try {
      const data = await fetchData();
      dispatch({ type: 'SET_STATE', payload: data });
      setLastSyncError(null);
    } catch (error) {
      console.error('Failed to refresh data:', error);
      setLastSyncError(error instanceof Error ? error.message : 'Failed to refresh');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  return (
    <AppContext.Provider value={{ state, dispatch, isLoading, isSyncing, lastSyncError, refresh }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
