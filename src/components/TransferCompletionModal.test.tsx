// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransferCompletionModal } from './TransferCompletionModal';
import type { Fish, TTMSession } from '../types';

const fish: Fish[] = [{
  id: 'fish-1', species: 'Yellow Tang', quantity: 1, ownerId: 'owner-1', status: 'alive', isPaid: false,
}];
const session: TTMSession = {
  id: 'session-1', name: 'Session', startDate: new Date(), transferIntervalHours: 72,
  totalTransfers: 2, status: 'active', fishIds: ['fish-1'],
  tubs: [
    { id: 'tub-a', name: 'Tub A', fishIds: ['fish-1'] },
    { id: 'tub-b', name: 'Tub B', fishIds: [] },
  ],
  transfers: [
    { id: 'transfer-1', scheduledDate: new Date(), status: 'pending', hydrogenPeroxideBath: false },
    { id: 'transfer-2', scheduledDate: new Date(), status: 'pending', hydrogenPeroxideBath: false },
  ],
};

describe('TransferCompletionModal', () => {
  it('records per-fish exit outcomes on the final transfer', async () => {
    const onSubmit = vi.fn();
    render(<TransferCompletionModal session={session} transferId="transfer-2" fish={fish} onSubmit={onSubmit} onClose={() => {}} />);
    const user = userEvent.setup();

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Finish quarantine' }).disabled).toBe(true);
    await user.click(screen.getByRole('radio', { name: /Holding tank/ }));
    await user.click(screen.getByRole('button', { name: 'Finish quarantine' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      sessionId: 'session-1',
      transferId: 'transfer-2',
      outcomes: [{ fishId: 'fish-1', outcome: 'holding' }],
    }));
    expect(onSubmit.mock.calls[0][0].movements).toBeUndefined();
    expect(onSubmit.mock.calls[0][0].checklist).toBeUndefined();
  });

  it('requires preparation checks and submits source-to-destination movements', async () => {
    const onSubmit = vi.fn();
    render(<TransferCompletionModal session={session} transferId="transfer-1" fish={fish} onSubmit={onSubmit} onClose={() => {}} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByLabelText('Destination for Yellow Tang'), 'tub-b');
    await user.click(screen.getByLabelText('Destination tub is clean and ready'));
    await user.click(screen.getByLabelText('Water parameters are matched'));
    await user.click(screen.getByLabelText('Dedicated equipment is ready'));
    await user.click(screen.getByRole('button', { name: 'Complete transfer' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      sessionId: 'session-1',
      transferId: 'transfer-1',
      movements: [{ fishId: 'fish-1', sourceTubId: 'tub-a', destinationTubId: 'tub-b' }],
      checklist: { destinationReady: true, parametersMatched: true, equipmentReady: true },
    }));
  });
});
