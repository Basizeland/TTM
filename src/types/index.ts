export interface Owner {
  id: string;
  name: string;
  color: string;
  phone?: string;
  email?: string;
  notes?: string;
}

export type FishStatus = 'alive' | 'deceased' | 'sold' | 'pickedUp';
export type FishDifficulty = 'easy' | 'moderate' | 'difficult' | 'expert';

export interface FishPricing {
  retailPrice?: number;      // Retail price of the fish
  costPrice?: number;        // Our cost to acquire the fish
  waterLabourCost: number;   // Water and labour cost (default $15)
  markupPercent: number;     // Markup percentage (default 25)
}

// Editable fish species database entry
export interface FishSpecies {
  id: string;
  name: string;
  category: string;
  difficulty: FishDifficulty;
  notes?: string;
  retailPrice?: number;      // Default retail price for this species
  costPrice?: number;        // Default cost price for this species
  waterLabourCost?: number;  // Default water & labour cost (overrides global default)
  markupPercent?: number;    // Default markup % (overrides global default)
}

export interface Fish {
  id: string;
  species: string;
  quantity: number;
  initialQuantity?: number;   // Immutable intake quantity for historical statistics
  ownerId: string;
  notes?: string;
  status: FishStatus;
  pricing?: FishPricing;
  isPaid: boolean;           // Whether customer has paid
  addedDate?: Date;           // When the fish entered the tracker
  soldDate?: Date;            // When the fish was sold
  soldPrice?: number;         // Actual sale price per fish
  pickedUpDate?: Date;        // When the customer collected the fish
  holdingSince?: Date;        // Set when quarantine ended in the post-QT holding tank
  photos?: FishPhoto[];       // References to photo files served from /api/photos
}

export interface FishPhoto {
  id: string;
  addedDate: Date;
}

export interface SessionObservation {
  id: string;
  date: Date;
  text: string;
  byUserId?: string;
  byUsername?: string;
}

// Calculate QT'd retail price: (retailPrice + waterLabourCost) * (1 + markupPercent/100)
export function calculateQTPrice(pricing: FishPricing): number | null {
  if (pricing.retailPrice === undefined) return null;
  return (pricing.retailPrice + pricing.waterLabourCost) * (1 + pricing.markupPercent / 100);
}

// Default pricing values
export const DEFAULT_WATER_LABOUR_COST = 15;
export const DEFAULT_MARKUP_PERCENT = 25;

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

export interface TransferMovement {
  fishId: string;
  sourceTubId: string;
  destinationTubId: string;
}

// Where each fish goes when the FINAL transfer ends quarantine
export type TransferOutcomeType = 'pickedUp' | 'holding';

export interface TransferOutcome {
  fishId: string;
  outcome: TransferOutcomeType;
}

export interface TransferChecklist {
  destinationReady: boolean;
  parametersMatched: boolean;
  equipmentReady: boolean;
}

export interface Transfer {
  id: string;
  scheduledDate: Date;
  completedDate?: Date;
  actualStartDate?: Date;
  status: TransferStatus;
  notes?: string;
  hydrogenPeroxideBath: boolean;
  movements?: TransferMovement[];
  outcomes?: TransferOutcome[];
  completedByUserId?: string;
  checklist?: TransferChecklist;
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
  observations?: SessionObservation[];
}

export interface AppState {
  owners: Owner[];
  fish: Fish[];
  sessions: TTMSession[];
  mortalityLog: MortalityLog[];
  fishSpecies: FishSpecies[];  // Editable fish species database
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
