import { describe, expect, it, vi } from 'vitest';
import { ApiClient, RevisionConflictError } from './client';

describe('ApiClient', () => {
  it('invokes browser fetch without rebinding its receiver', async () => {
    const strictFetcher = function (this: unknown) {
      if (this !== undefined) throw new TypeError('fetch receiver was rebound');
      return Promise.resolve(new Response(JSON.stringify({
        revision: 0,
        state: { owners: [], fish: [], sessions: [], mortalityLog: [], fishSpecies: [] },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    } as typeof fetch;

    const snapshot = await new ApiClient(strictFetcher).loadData();

    expect(snapshot.revision).toBe(0);
  });

  it('sends one revisioned command instead of replacing the whole dataset', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      revision: 4,
      state: { owners: [], fish: [], sessions: [], mortalityLog: [], fishSpecies: [] },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const client = new ApiClient(fetcher);
    const action = { type: 'DELETE_OWNER' as const, payload: 'owner-1' };

    await client.command(action, 3);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('/api/commands', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ expectedRevision: 3, action }),
    }));
  });

  it('surfaces the latest server snapshot when a command conflicts', async () => {
    const latest = { owners: [], fish: [], sessions: [], mortalityLog: [], fishSpecies: [] };
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: 'Revision conflict', revision: 9, state: latest,
    }), { status: 409, headers: { 'Content-Type': 'application/json' } }));
    const client = new ApiClient(fetcher);

    await expect(client.command({ type: 'DELETE_OWNER', payload: 'owner-1' }, 3))
      .rejects.toEqual(expect.objectContaining<Partial<RevisionConflictError>>({
        revision: 9,
        state: latest,
      }));
  });
});
