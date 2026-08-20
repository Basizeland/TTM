import type { AppState } from '../types';

export interface SpeciesStats {
  species: string;
  totalQuarantined: number;
  totalDied: number;
  survivalRate: number;
  sessions: number;
}

export interface QuarantineStatistics {
  species: SpeciesStats[];
  totalFishQuarantined: number;
  totalDeaths: number;
  overallSurvivalRate: number;
}

export function calculateQuarantineStatistics(state: AppState): QuarantineStatistics {
  const bySpecies: Record<string, SpeciesStats> = {};

  for (const session of state.sessions) {
    for (const fishId of session.fishIds) {
      const fish = state.fish.find((candidate) => candidate.id === fishId);
      if (!fish) continue;
      bySpecies[fish.species] ??= {
        species: fish.species,
        totalQuarantined: 0,
        totalDied: 0,
        survivalRate: 100,
        sessions: 0,
      };
      bySpecies[fish.species].totalQuarantined += fish.initialQuantity ?? fish.quantity;
      bySpecies[fish.species].sessions += 1;
    }
  }

  for (const log of state.mortalityLog) {
    if (!bySpecies[log.species]) {
      const fish = state.fish.find((candidate) => candidate.id === log.fishId);
      bySpecies[log.species] = {
        species: log.species,
        totalQuarantined: fish?.initialQuantity ?? log.quantity,
        totalDied: 0,
        survivalRate: 100,
        sessions: log.sessionId ? 1 : 0,
      };
    }
    bySpecies[log.species].totalDied += log.quantity;
  }

  for (const stats of Object.values(bySpecies)) {
    stats.survivalRate = stats.totalQuarantined > 0
      ? Math.max(0, Math.round(((stats.totalQuarantined - stats.totalDied) / stats.totalQuarantined) * 100))
      : 100;
  }

  const species = Object.values(bySpecies).sort((a, b) => b.totalQuarantined - a.totalQuarantined);
  const totalFishQuarantined = species.reduce((sum, item) => sum + item.totalQuarantined, 0);
  const totalDeaths = species.reduce((sum, item) => sum + item.totalDied, 0);
  const overallSurvivalRate = totalFishQuarantined > 0
    ? Math.max(0, Math.round(((totalFishQuarantined - totalDeaths) / totalFishQuarantined) * 100))
    : 100;

  return { species, totalFishQuarantined, totalDeaths, overallSurvivalRate };
}
