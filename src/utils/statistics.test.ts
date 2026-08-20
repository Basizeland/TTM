import { expect, it } from 'vitest';
import { calculateQuarantineStatistics } from './statistics';
import type { AppState } from '../types';

it('uses immutable intake quantity when calculating partial-mortality survival', () => {
  const state: AppState = {
    owners: [], fishSpecies: [],
    fish: [{
      id: 'cohort', species: 'Chromis', quantity: 8, initialQuantity: 10,
      ownerId: 'owner', status: 'alive', isPaid: false,
    }],
    sessions: [{
      id: 'session', name: 'Session', startDate: new Date(), transferIntervalHours: 72,
      totalTransfers: 2, transfers: [], tubs: [], fishIds: ['cohort'], status: 'completed',
    }],
    mortalityLog: [{
      id: 'death', fishId: 'cohort', sessionId: 'session', species: 'Chromis',
      ownerId: 'owner', quantity: 2, date: new Date(),
    }],
  };

  const result = calculateQuarantineStatistics(state);
  expect(result.totalFishQuarantined).toBe(10);
  expect(result.totalDeaths).toBe(2);
  expect(result.overallSurvivalRate).toBe(80);
  expect(result.species[0].survivalRate).toBe(80);
});
