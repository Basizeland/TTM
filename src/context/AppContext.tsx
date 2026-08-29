/* Context modules intentionally export both provider and consumer hook. */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Owner, Fish, TTMSession, AppState, MortalityLog, FishSpecies, TransferChecklist, TransferMovement, TransferOutcome, FishPhoto } from '../types';
import { apiClient, AuthenticationError, RevisionConflictError, type AuthUser } from '../api/client';

export type Action =
  | { type: 'SET_STATE'; payload: AppState }
  | { type: 'ADD_OWNER'; payload: Owner }
  | { type: 'UPDATE_OWNER'; payload: Owner }
  | { type: 'DELETE_OWNER'; payload: string }
  | { type: 'ADD_FISH'; payload: Fish }
  | { type: 'UPDATE_FISH'; payload: Fish }
  | { type: 'DELETE_FISH'; payload: string }
  | { type: 'MARK_FISH_SOLD'; payload: { fishId: string; soldDate: Date; soldPrice?: number } }
  | { type: 'UNMARK_FISH_SOLD'; payload: string }
  | { type: 'MARK_FISH_PICKED_UP'; payload: { fishId: string; pickedUpDate: Date } }
  | { type: 'UNMARK_FISH_PICKED_UP'; payload: string }
  | { type: 'TOGGLE_FISH_PAID'; payload: string }
  | { type: 'IMPORT_FISH'; payload: { owners: Owner[]; fish: Fish[] } }
  | { type: 'ADD_SESSION'; payload: TTMSession }
  | { type: 'RESCHEDULE_SESSION'; payload: { sessionId: string; startDate: Date } }
  | { type: 'CANCEL_SESSION'; payload: string }
  | { type: 'ADD_SESSION_NOTE'; payload: { sessionId: string; note: { id: string; date: Date; text: string } } }
  | { type: 'ADD_FISH_PHOTO'; payload: { fishId: string; photo: FishPhoto } }
  | { type: 'REMOVE_FISH_PHOTO'; payload: { fishId: string; photoId: string } }
  | { type: 'DELETE_SESSION'; payload: string }
  | { type: 'ASSIGN_FISH_TO_TUB'; payload: { sessionId: string; fishId: string; tubId: string | null } }
  | { type: 'COMPLETE_TRANSFER'; payload: {
      sessionId: string;
      transferId: string;
      actualStartDate: Date;
      // Intermediate transfers move fish between tubs with a prep checklist;
      // the final transfer records per-fish exit outcomes instead.
      movements?: TransferMovement[];
      checklist?: TransferChecklist;
      outcomes?: TransferOutcome[];
      notes?: string;
    } }
  | { type: 'ADD_FISH_TO_SESSION'; payload: { sessionId: string; fishId: string } }
  | { type: 'REMOVE_FISH_FROM_SESSION'; payload: { sessionId: string; fishId: string } }
  | { type: 'RECORD_MORTALITY'; payload: MortalityLog }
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

export type LoadStatus = 'loading' | 'loaded' | 'failed' | 'unauthenticated';

interface AppContextType {
  state: AppState;
  dispatch: (action: Exclude<Action, { type: 'SET_STATE' }>) => void;
  user: AuthUser | null;
  loadStatus: LoadStatus;
  isLoading: boolean;
  isSyncing: boolean;
  lastSyncError: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function parseData(data: AppState): AppState {
  return {
    ...initialState,
    ...data,
    sessions: (data.sessions || []).map((session: TTMSession) => ({
      ...session,
      startDate: new Date(session.startDate),
      observations: session.observations?.map((observation) => ({
        ...observation,
        date: new Date(observation.date),
      })),
      transfers: session.transfers.map((transfer) => ({
        ...transfer,
        scheduledDate: new Date(transfer.scheduledDate),
        completedDate: transfer.completedDate ? new Date(transfer.completedDate) : undefined,
        actualStartDate: transfer.actualStartDate ? new Date(transfer.actualStartDate) : undefined,
      })),
    })),
    mortalityLog: (data.mortalityLog || []).map((log: MortalityLog) => ({
      ...log,
      date: new Date(log.date),
    })),
    fish: (data.fish || []).map((fish: Fish) => ({
      ...fish,
      status: fish.status || 'alive',
      isPaid: fish.isPaid ?? false,
      initialQuantity: fish.initialQuantity ?? fish.quantity,
      addedDate: fish.addedDate ? new Date(fish.addedDate) : undefined,
      soldDate: fish.soldDate ? new Date(fish.soldDate) : undefined,
      pickedUpDate: fish.pickedUpDate ? new Date(fish.pickedUpDate) : undefined,
      holdingSince: fish.holdingSince ? new Date(fish.holdingSince) : undefined,
      photos: fish.photos?.map((photo) => ({ ...photo, addedDate: new Date(photo.addedDate) })),
    })),
    fishSpecies: data.fishSpecies || [],
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const revisionRef = useRef(0);
  const commandQueueRef = useRef<Promise<void>>(Promise.resolve());
  const queuedCountRef = useRef(0);
  const hasQueueErrorRef = useRef(false);

  const loadSnapshot = useCallback(async () => {
    const snapshot = await apiClient.loadData();
    revisionRef.current = snapshot.revision;
    setState(parseData(snapshot.state));
    setLoadStatus('loaded');
    hasQueueErrorRef.current = false;
    setLastSyncError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        const currentUser = await apiClient.me();
        if (cancelled) return;
        setUser(currentUser);
        await loadSnapshot();
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AuthenticationError) {
          setUser(null);
          setLoadStatus('unauthenticated');
        } else {
          setLoadStatus('failed');
          setLastSyncError(error instanceof Error ? error.message : 'Failed to load data');
        }
      }
    }
    initialize();
    return () => { cancelled = true; };
  }, [loadSnapshot]);

  const login = useCallback(async (username: string, password: string) => {
    setLoadStatus('loading');
    setLastSyncError(null);
    try {
      const authenticatedUser = await apiClient.login(username, password);
      setUser(authenticatedUser);
      await loadSnapshot();
    } catch (error) {
      setLoadStatus('unauthenticated');
      throw error;
    }
  }, [loadSnapshot]);

  const logout = useCallback(async () => {
    await commandQueueRef.current;
    await apiClient.logout();
    setUser(null);
    setState(initialState);
    revisionRef.current = 0;
    setLoadStatus('unauthenticated');
    setLastSyncError(null);
  }, []);

  const dispatch = useCallback((action: Exclude<Action, { type: 'SET_STATE' }>) => {
    if (user?.role === 'viewer') {
      setLastSyncError('This account is read-only.');
      return;
    }
    if (loadStatus !== 'loaded') {
      setLastSyncError('Data is not loaded; the action was not sent.');
      return;
    }
    queuedCountRef.current += 1;
    setIsSyncing(true);
    commandQueueRef.current = commandQueueRef.current.then(async () => {
      try {
        const snapshot = await apiClient.command(action, revisionRef.current);
        revisionRef.current = snapshot.revision;
        setState(parseData(snapshot.state));
        if (!hasQueueErrorRef.current) setLastSyncError(null);
      } catch (error) {
        hasQueueErrorRef.current = true;
        if (error instanceof RevisionConflictError) {
          revisionRef.current = error.revision;
          setState(parseData(error.state));
        }
        if (error instanceof AuthenticationError) {
          setUser(null);
          setLoadStatus('unauthenticated');
        }
        setLastSyncError(error instanceof Error ? error.message : 'Failed to save action');
      } finally {
        queuedCountRef.current -= 1;
        if (queuedCountRef.current === 0) setIsSyncing(false);
      }
    });
  }, [loadStatus, user]);

  const refresh = useCallback(async () => {
    setIsSyncing(true);
    try {
      await commandQueueRef.current;
      if (!user) {
        const currentUser = await apiClient.me();
        setUser(currentUser);
      }
      await loadSnapshot();
    } catch (error) {
      if (error instanceof AuthenticationError) {
        setUser(null);
        setLoadStatus('unauthenticated');
      } else {
        setLoadStatus('failed');
      }
      setLastSyncError(error instanceof Error ? error.message : 'Failed to refresh');
    } finally {
      setIsSyncing(false);
    }
  }, [loadSnapshot, user]);

  return (
    <AppContext.Provider value={{
      state,
      dispatch,
      user,
      loadStatus,
      isLoading: loadStatus === 'loading',
      isSyncing,
      lastSyncError,
      login,
      logout,
      refresh,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
