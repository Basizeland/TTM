import type { TTMSession, Transfer, Tub, AppState, Fish } from '../types';
import {
  TRANSFER_INTERVAL_HOURS,
  TOTAL_TRANSFERS,
  HYDROGEN_PEROXIDE_BATH_TRANSFERS,
} from '../types';

export function generateId(): string {
  return crypto.randomUUID();
}

export function toLocalDateTimeInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getAvailableFish(state: AppState, currentSessionId?: string): Fish[] {
  return state.fish.filter((fish) =>
    fish.status === 'alive' &&
    !state.sessions.some((session) =>
      session.status === 'active' &&
      session.id !== currentSessionId &&
      session.fishIds.includes(fish.id)
    )
  );
}

export function createTransfers(
  startDate: Date,
  intervalHours: number = TRANSFER_INTERVAL_HOURS,
  totalTransfers: number = TOTAL_TRANSFERS
): Transfer[] {
  const transfers: Transfer[] = [];

  for (let i = 0; i < totalTransfers; i++) {
    const scheduledDate = new Date(startDate.getTime() + intervalHours * (i + 1) * 60 * 60 * 1000);

    transfers.push({
      id: generateId(),
      scheduledDate,
      status: 'pending',
      hydrogenPeroxideBath: HYDROGEN_PEROXIDE_BATH_TRANSFERS.includes(i),
    });
  }

  return transfers;
}

export function createTubs(count: number = 6): Tub[] {
  return Array.from({ length: count }, (_, i) => ({
    id: generateId(),
    name: `Tub ${i + 1}`,
    fishIds: [],
  }));
}

export function createSession(
  name: string,
  startDate: Date,
  fishIds: string[],
  intervalHours: number = TRANSFER_INTERVAL_HOURS,
  totalTransfers: number = TOTAL_TRANSFERS,
  tubCount: number = 6
): TTMSession {
  return {
    id: generateId(),
    name,
    startDate,
    transferIntervalHours: intervalHours,
    totalTransfers,
    transfers: createTransfers(startDate, intervalHours, totalTransfers),
    tubs: createTubs(tubCount),
    fishIds,
    status: 'active',
  };
}

export function getTransferStatus(transfer: Transfer, now: Date = new Date()): 'pending' | 'completed' | 'overdue' {
  if (transfer.status === 'completed') return 'completed';
  if (now > transfer.scheduledDate) return 'overdue';
  return 'pending';
}

export function getNextTransfer(session: TTMSession): Transfer | undefined {
  return session.transfers.find((t) => t.status !== 'completed');
}

export function getTimeUntilTransfer(transfer: Transfer, now: Date = new Date()): {
  hours: number;
  minutes: number;
  isOverdue: boolean;
} {
  const diff = transfer.scheduledDate.getTime() - now.getTime();
  const isOverdue = diff < 0;
  const absDiff = Math.abs(diff);

  const hours = Math.floor(absDiff / (1000 * 60 * 60));
  const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));

  return { hours, minutes, isOverdue };
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(date: Date): string {
  return `${formatTime(date)} - ${formatDate(date)}`;
}

export function getSessionProgress(session: TTMSession): {
  completed: number;
  total: number;
  percentage: number;
} {
  const completed = session.transfers.filter((t) => t.status === 'completed').length;
  const total = session.transfers.length;
  return {
    completed,
    total,
    percentage: total > 0 ? (completed / total) * 100 : 0,
  };
}

export function getEstimatedEndDate(session: TTMSession): Date {
  const lastTransfer = session.transfers[session.transfers.length - 1];
  return lastTransfer?.scheduledDate || session.startDate;
}
