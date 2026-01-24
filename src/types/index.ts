export interface Owner {
  id: string;
  name: string;
  color: string;
}

export type FishStatus = 'alive' | 'deceased';

export interface Fish {
  id: string;
  species: string;
  quantity: number;
  ownerId: string;
  notes?: string;
  status: FishStatus;
}

export interface MortalityLog {
  id: string;
  fishId: string;
  sessionId?: string;
  species: string;
  ownerId: string;
  quantity: number;
  date: Date;
  tubId?: string;
  notes?: string;
}

export interface Tub {
  id: string;
  name: string;
  fishIds: string[];
}

export type TransferStatus = 'pending' | 'completed' | 'overdue';

export interface Transfer {
  id: string;
  scheduledDate: Date;
  completedDate?: Date;
  status: TransferStatus;
  notes?: string;
  hydrogenPeroxideBath: boolean;
}

export interface TTMSession {
  id: string;
  name: string;
  startDate: Date;
  transferIntervalHours: number;
  totalTransfers: number;
  transfers: Transfer[];
  tubs: Tub[];
  fishIds: string[];
  status: 'active' | 'completed' | 'cancelled';
  notes?: string;
}

export interface AppState {
  owners: Owner[];
  fish: Fish[];
  sessions: TTMSession[];
  mortalityLog: MortalityLog[];
}

export const DEFAULT_OWNER_COLORS = [
  '#FF6B35', // Orange (Quentin)
  '#4ECDC4', // Teal (For Sale)
  '#FF1493', // Deep Pink (Brett)
  '#9B59B6', // Purple (Victoria)
  '#F39C12', // Orange-Yellow (Joey)
  '#3498DB', // Blue (JC)
  '#1ABC9C', // Turquoise (Goth)
  '#E74C3C', // Red (Sarkis)
  '#2ECC71', // Green (AJ)
  '#95A5A6', // Gray
];

export const TRANSFER_INTERVAL_HOURS = 72; // Standard TTM is 72 hours between transfers
export const TOTAL_TRANSFERS = 4; // Standard TTM has 4 transfers
export const HYDROGEN_PEROXIDE_BATH_TRANSFERS = [0, 2]; // Bath at transfer 1 and 3 (0-indexed)
