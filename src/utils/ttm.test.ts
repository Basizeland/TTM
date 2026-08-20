/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { getAvailableFish, toLocalDateTimeInput, createTransfers } from './ttm';
import type { AppState } from '../types';

describe('toLocalDateTimeInput', () => {
  it('preserves local wall-clock components instead of converting through UTC', () => {
    const localDate = new Date(2026, 0, 2, 3, 4, 0);
    expect(toLocalDateTimeInput(localDate)).toBe('2026-01-02T03:04');
  });
});

describe('createTransfers', () => {
  it('uses elapsed-hour durations across daylight-saving transitions', () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
      const start = new Date(2026, 2, 7, 12, 0, 0);
      const [transfer] = createTransfers(start, 72, 1);
      expect((transfer.scheduledDate.getTime() - start.getTime()) / 3_600_000).toBe(72);
    } finally {
      process.env.TZ = previousTimezone;
    }
  });
});

describe('getAvailableFish', () => {
  it('excludes deceased fish and fish assigned to another active session', () => {
    const state: AppState = {
      owners: [], fishSpecies: [], mortalityLog: [],
      fish: [
        { id: 'alive-free', species: 'A', quantity: 1, ownerId: 'o', status: 'alive', isPaid: false },
        { id: 'dead', species: 'B', quantity: 0, ownerId: 'o', status: 'deceased', isPaid: false },
        { id: 'active', species: 'C', quantity: 1, ownerId: 'o', status: 'alive', isPaid: false },
      ],
      sessions: [{
        id: 'other', name: 'Other', startDate: new Date(), transferIntervalHours: 72, totalTransfers: 2,
        transfers: [], tubs: [], fishIds: ['active'], status: 'active',
      }],
    };
    expect(getAvailableFish(state).map((fish) => fish.id)).toEqual(['alive-free']);
  });
});
