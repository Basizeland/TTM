import { createContext, useContext, useReducer, useEffect, type ReactNode } from 'react';
import type { Owner, Fish, TTMSession, AppState } from '../types';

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
  | { type: 'COMPLETE_TRANSFER'; payload: { sessionId: string; transferId: string } };

const initialState: AppState = {
  owners: [],
  fish: [],
  sessions: [],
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

    default:
      return state;
  }
}

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'ttm-quarantine-tracker';

function loadState(): AppState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Convert date strings back to Date objects
      parsed.sessions = parsed.sessions.map((session: TTMSession) => ({
        ...session,
        startDate: new Date(session.startDate),
        transfers: session.transfers.map((t) => ({
          ...t,
          scheduledDate: new Date(t.scheduledDate),
          completedDate: t.completedDate ? new Date(t.completedDate) : undefined,
        })),
      }));
      return parsed;
    }
  } catch (e) {
    console.error('Failed to load state:', e);
  }
  return initialState;
}

function saveState(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save state:', e);
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState, loadState);

  useEffect(() => {
    saveState(state);
  }, [state]);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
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
