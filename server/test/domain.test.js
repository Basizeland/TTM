import test from 'node:test';
import assert from 'node:assert/strict';
import { actionSchema, applyAction, roleCanRunAction, validateStateIntegrity } from '../domain.js';

const state = {
  owners: [{ id: 'owner-1', name: 'Eastwood', color: '#123456' }],
  fish: [{
    id: 'fish-1', species: 'Yellow Tang', quantity: 1, initialQuantity: 1,
    ownerId: 'owner-1', status: 'alive', isPaid: false,
  }],
  sessions: [{
    id: 'session-1', name: 'Test session', startDate: '2026-08-20T00:00:00.000Z',
    transferIntervalHours: 72, totalTransfers: 2, status: 'active', fishIds: ['fish-1'],
    tubs: [
      { id: 'tub-a', name: 'Tub A', fishIds: ['fish-1'] },
      { id: 'tub-b', name: 'Tub B', fishIds: [] },
    ],
    transfers: [
      { id: 'transfer-1', scheduledDate: '2026-08-23T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: false },
      { id: 'transfer-2', scheduledDate: '2026-08-26T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: false },
    ],
  }],
  mortalityLog: [],
  fishSpecies: [],
};

test('completing a transfer records auditable movements and updates tub occupancy', () => {
  const action = actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1',
      transferId: 'transfer-1',
      actualStartDate: '2026-08-23T00:01:00.000Z',
      movements: [{ fishId: 'fish-1', sourceTubId: 'tub-a', destinationTubId: 'tub-b' }],
      checklist: {
        destinationReady: true,
        parametersMatched: true,
        equipmentReady: true,
      },
      notes: 'Transfer completed normally',
    },
  });

  const next = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  const session = next.sessions[0];
  assert.deepEqual(session.tubs[0].fishIds, []);
  assert.deepEqual(session.tubs[1].fishIds, ['fish-1']);
  assert.equal(session.transfers[0].status, 'completed');
  assert.equal(session.transfers[0].completedByUserId, 'tech-1');
  assert.deepEqual(session.transfers[0].movements, action.payload.movements);
});

test('a transfer cannot complete with missing or duplicate fish movements', () => {
  const twoFishState = structuredClone(state);
  twoFishState.fish.push({
    id: 'fish-2', species: 'Clownfish', quantity: 1, initialQuantity: 1,
    ownerId: 'owner-1', status: 'alive', isPaid: false,
  });
  twoFishState.sessions[0].fishIds.push('fish-2');
  twoFishState.sessions[0].tubs[0].fishIds.push('fish-2');
  const incomplete = actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-1', actualStartDate: '2026-08-23T00:01:00.000Z',
      movements: [{ fishId: 'fish-1', sourceTubId: 'tub-a', destinationTubId: 'tub-b' }],
      checklist: { destinationReady: true, parametersMatched: true, equipmentReady: true },
    },
  });
  assert.throws(() => applyAction(twoFishState, incomplete, { id: 'tech-1', role: 'technician' }), /exactly once/);
});

test('technicians use constrained tub assignment instead of unrestricted session replacement', () => {
  assert.equal(roleCanRunAction('technician', 'UPDATE_SESSION'), false);
  assert.equal(roleCanRunAction('technician', 'ASSIGN_FISH_TO_TUB'), true);

  const action = actionSchema.parse({
    type: 'ASSIGN_FISH_TO_TUB',
    payload: { sessionId: 'session-1', fishId: 'fish-1', tubId: 'tub-b' },
  });
  const next = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  assert.deepEqual(next.sessions[0].tubs[0].fishIds, []);
  assert.deepEqual(next.sessions[0].tubs[1].fishIds, ['fish-1']);
});

test('mortality is recorded atomically with quantity and session membership', () => {
  const action = actionSchema.parse({
    type: 'RECORD_MORTALITY',
    payload: {
      id: 'death-1', fishId: 'fish-1', sessionId: 'session-1', species: 'Yellow Tang',
      ownerId: 'owner-1', quantity: 1, date: '2026-08-23T00:05:00.000Z', tubId: 'tub-a',
    },
  });
  const next = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  assert.equal(next.fish[0].quantity, 0);
  assert.equal(next.fish[0].status, 'deceased');
  assert.deepEqual(next.sessions[0].fishIds, []);
  assert.deepEqual(next.sessions[0].tubs[0].fishIds, []);
  assert.equal(next.mortalityLog[0].id, 'death-1');
});

test('fish intake quantity is immutable during later edits', () => {
  const action = actionSchema.parse({
    type: 'UPDATE_FISH',
    payload: { ...state.fish[0], species: 'Changed species', quantity: 0, status: 'deceased', initialQuantity: 999, notes: 'Edited' },
  });
  const next = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  assert.equal(next.fish[0].initialQuantity, 1);
  assert.equal(next.fish[0].quantity, 1);
  assert.equal(next.fish[0].status, 'alive');
  assert.equal(next.fish[0].species, 'Yellow Tang');
  assert.equal(next.fish[0].notes, 'Edited');
});

test('a fish cannot be enrolled in two active sessions', () => {
  const duplicateSession = {
    ...state.sessions[0],
    id: 'session-2',
    name: 'Duplicate active session',
    transfers: state.sessions[0].transfers.map((transfer) => ({ ...transfer, id: `${transfer.id}-copy` })),
    tubs: state.sessions[0].tubs.map((tub) => ({ ...tub, id: `${tub.id}-copy` })),
  };
  assert.throws(
    () => applyAction(state, actionSchema.parse({ type: 'ADD_SESSION', payload: duplicateSession }), { id: 'tech-1', role: 'technician' }),
    /already in an active session/,
  );
});

test('unsafe bypass actions and forged new-session history are rejected', () => {
  assert.throws(() => actionSchema.parse({
    type: 'LOG_MORTALITY',
    payload: { id: 'm', fishId: 'fish-1', species: 'Yellow Tang', ownerId: 'owner-1', quantity: 1, date: new Date().toISOString() },
  }));
  assert.throws(() => actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-1', actualStartDate: new Date().toISOString(),
      movements: [{ fishId: 'fish-1', destinationTubId: 'tub-b' }],
      checklist: { destinationReady: true, parametersMatched: true, equipmentReady: true },
    },
  }));

  const pendingWithForgedEvidence = structuredClone(state.sessions[0]);
  pendingWithForgedEvidence.id = 'pending-forged-session';
  pendingWithForgedEvidence.transfers = pendingWithForgedEvidence.transfers.map((transfer) => ({
    ...transfer,
    actualStartDate: new Date().toISOString(),
    checklist: { destinationReady: true, parametersMatched: true, equipmentReady: true },
  }));
  assert.throws(
    () => applyAction(state, actionSchema.parse({ type: 'ADD_SESSION', payload: pendingWithForgedEvidence }), { id: 'tech-1', role: 'technician' }),
    /must begin active/,
  );

  const forged = structuredClone(state.sessions[0]);
  forged.id = 'forged-session';
  forged.status = 'completed';
  forged.transfers = forged.transfers.map((transfer) => ({
    ...transfer,
    status: 'completed',
    completedDate: new Date().toISOString(),
    completedByUserId: 'forged-user',
  }));
  assert.throws(
    () => applyAction(state, actionSchema.parse({ type: 'ADD_SESSION', payload: forged }), { id: 'tech-1', role: 'technician' }),
    /must begin active/,
  );
});

test('whole-state validation rejects duplicate active enrollment', () => {
  const corrupted = structuredClone(state);
  const duplicate = structuredClone(state.sessions[0]);
  duplicate.id = 'session-duplicate';
  duplicate.transfers = duplicate.transfers.map((transfer) => ({ ...transfer, id: `${transfer.id}-duplicate` }));
  duplicate.tubs = duplicate.tubs.map((tub) => ({ ...tub, id: `${tub.id}-duplicate` }));
  corrupted.sessions.push(duplicate);
  assert.throws(() => validateStateIntegrity(corrupted), /multiple active sessions/);
});

test('selling a fish archives it, marks it paid, and removes it from active sessions', () => {
  const action = actionSchema.parse({
    type: 'MARK_FISH_SOLD',
    payload: { fishId: 'fish-1', soldDate: '2026-08-25T00:00:00.000Z', soldPrice: 131.24 },
  });

  const next = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  const fish = next.fish[0];
  assert.equal(fish.status, 'sold');
  assert.equal(fish.isPaid, true);
  assert.equal(fish.soldPrice, 131.24);
  assert.deepEqual(next.sessions[0].fishIds, []);
  assert.deepEqual(next.sessions[0].tubs[0].fishIds, []);
  validateStateIntegrity(next);

  // Sold fish cannot be sold again, but the sale can be reversed
  assert.throws(() => applyAction(next, action, { id: 'tech-1', role: 'technician' }), /Only living fish/);
  const reverted = applyAction(next, actionSchema.parse({
    type: 'UNMARK_FISH_SOLD',
    payload: 'fish-1',
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(reverted.fish[0].status, 'alive');
  assert.equal(reverted.fish[0].soldDate, undefined);
  assert.equal(reverted.fish[0].soldPrice, undefined);
});

test('payment status toggles atomically', () => {
  const action = actionSchema.parse({ type: 'TOGGLE_FISH_PAID', payload: 'fish-1' });
  const paid = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  assert.equal(paid.fish[0].isPaid, true);
  const unpaid = applyAction(paid, action, { id: 'tech-1', role: 'technician' });
  assert.equal(unpaid.fish[0].isPaid, false);
});

test('bulk import creates owners and fish together and is manager-only', () => {
  const action = actionSchema.parse({
    type: 'IMPORT_FISH',
    payload: {
      owners: [{ id: 'owner-2', name: 'Brett', color: '#ff1493' }],
      fish: [
        {
          id: 'fish-2', species: 'Clownfish', quantity: 2, ownerId: 'owner-2',
          status: 'alive', isPaid: false, addedDate: '2026-08-25T00:00:00.000Z',
        },
        {
          id: 'fish-3', species: 'Coral Beauty Angel', quantity: 1, ownerId: 'owner-1',
          status: 'alive', isPaid: true,
        },
      ],
    },
  });

  assert.equal(roleCanRunAction('technician', 'IMPORT_FISH'), false);
  assert.equal(roleCanRunAction('manager', 'IMPORT_FISH'), true);

  const next = applyAction(state, action, { id: 'manager-1', role: 'manager' });
  assert.equal(next.owners.length, 2);
  assert.equal(next.fish.length, 3);
  assert.equal(next.fish[1].initialQuantity, 2);
  validateStateIntegrity(next);

  // Importing an existing fish id is rejected
  const duplicate = structuredClone(action);
  duplicate.payload.owners = [];
  duplicate.payload.fish = [{
    id: 'fish-1', species: 'Yellow Tang', quantity: 1, ownerId: 'owner-1',
    status: 'alive', isPaid: false,
  }];
  assert.throws(() => applyAction(state, duplicate, { id: 'manager-1', role: 'manager' }), /already exists/);
});

test('editing a fish preserves its sale record and intake date', () => {
  const soldState = structuredClone(state);
  soldState.sessions = [];
  soldState.fish[0] = {
    ...soldState.fish[0],
    addedDate: '2026-08-01T00:00:00.000Z',
    status: 'sold',
    soldDate: '2026-08-25T00:00:00.000Z',
    soldPrice: 100,
    isPaid: true,
  };
  const action = actionSchema.parse({
    type: 'UPDATE_FISH',
    payload: {
      id: 'fish-1', species: 'Yellow Tang', quantity: 1, ownerId: 'owner-1',
      status: 'alive', isPaid: true, notes: 'Updated notes',
    },
  });
  const next = applyAction(soldState, action, { id: 'manager-1', role: 'manager' });
  assert.equal(next.fish[0].status, 'sold');
  assert.equal(next.fish[0].soldPrice, 100);
  assert.equal(next.fish[0].addedDate, '2026-08-01T00:00:00.000Z');
  assert.equal(next.fish[0].notes, 'Updated notes');
});

function completedFirstTransferState() {
  const prepared = structuredClone(state);
  prepared.sessions[0].transfers[0] = {
    ...prepared.sessions[0].transfers[0],
    status: 'completed',
    completedDate: '2026-08-23T01:00:00.000Z',
  };
  prepared.sessions[0].tubs = [
    { id: 'tub-a', name: 'Tub A', fishIds: [] },
    { id: 'tub-b', name: 'Tub B', fishIds: ['fish-1'] },
  ];
  return prepared;
}

test('the final transfer records exit outcomes and ends quarantine', () => {
  const prepared = completedFirstTransferState();
  const holding = applyAction(prepared, actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-2',
      actualStartDate: '2026-08-26T00:01:00.000Z',
      outcomes: [{ fishId: 'fish-1', outcome: 'holding' }],
    },
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(holding.sessions[0].status, 'completed');
  assert.equal(holding.fish[0].status, 'alive');
  assert.equal(holding.fish[0].holdingSince, '2026-08-26T00:01:00.000Z');
  assert.deepEqual(holding.sessions[0].transfers[1].outcomes, [{ fishId: 'fish-1', outcome: 'holding' }]);
  assert.deepEqual(holding.sessions[0].tubs.map((tub) => tub.fishIds), [[], []]);
  validateStateIntegrity(holding);

  const pickedUp = applyAction(prepared, actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-2',
      actualStartDate: '2026-08-26T00:01:00.000Z',
      outcomes: [{ fishId: 'fish-1', outcome: 'pickedUp' }],
    },
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(pickedUp.fish[0].status, 'pickedUp');
  assert.equal(pickedUp.fish[0].pickedUpDate, '2026-08-26T00:01:00.000Z');
  validateStateIntegrity(pickedUp);
});

test('movements and outcomes cannot cross between intermediate and final transfers', () => {
  const prepared = completedFirstTransferState();
  // Final transfer refuses tub movements
  assert.throws(() => applyAction(prepared, actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-2',
      actualStartDate: '2026-08-26T00:01:00.000Z',
      movements: [{ fishId: 'fish-1', sourceTubId: 'tub-b', destinationTubId: 'tub-a' }],
      checklist: { destinationReady: true, parametersMatched: true, equipmentReady: true },
    },
  }), { id: 'tech-1', role: 'technician' }), /exit outcomes, not tub movements/);

  // Intermediate transfer refuses exit outcomes
  assert.throws(() => applyAction(state, actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-1',
      actualStartDate: '2026-08-23T00:01:00.000Z',
      outcomes: [{ fishId: 'fish-1', outcome: 'holding' }],
    },
  }), { id: 'tech-1', role: 'technician' }), /Only the final transfer records exit outcomes|require tub movements/);

  // Final transfer needs an outcome for every fish
  assert.throws(() => applyAction(prepared, actionSchema.parse({
    type: 'COMPLETE_TRANSFER',
    payload: {
      sessionId: 'session-1', transferId: 'transfer-2',
      actualStartDate: '2026-08-26T00:01:00.000Z',
      outcomes: [
        { fishId: 'fish-1', outcome: 'holding' },
        { fishId: 'fish-1', outcome: 'pickedUp' },
      ],
    },
  }), { id: 'tech-1', role: 'technician' }), /exactly one exit outcome/);
});

test('holding fish can be picked up later or re-enter quarantine', () => {
  const holdingState = structuredClone(state);
  holdingState.sessions = [];
  holdingState.fish[0].holdingSince = '2026-08-26T00:01:00.000Z';

  // Picked up from the holding tank
  const picked = applyAction(holdingState, actionSchema.parse({
    type: 'MARK_FISH_PICKED_UP',
    payload: { fishId: 'fish-1', pickedUpDate: '2026-08-28T00:00:00.000Z' },
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(picked.fish[0].status, 'pickedUp');
  assert.equal(picked.fish[0].pickedUpDate, '2026-08-28T00:00:00.000Z');
  assert.throws(() => applyAction(picked, actionSchema.parse({
    type: 'MARK_FISH_PICKED_UP',
    payload: { fishId: 'fish-1', pickedUpDate: '2026-08-28T00:00:00.000Z' },
  }), { id: 'tech-1', role: 'technician' }), /Only living fish/);

  const undone = applyAction(picked, actionSchema.parse({
    type: 'UNMARK_FISH_PICKED_UP',
    payload: 'fish-1',
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(undone.fish[0].status, 'alive');
  assert.equal(undone.fish[0].pickedUpDate, undefined);

  // Re-entering a session clears the holding marker
  const reentered = applyAction(holdingState, actionSchema.parse({
    type: 'ADD_SESSION',
    payload: {
      id: 'session-2', name: 'Requarantine', startDate: '2026-09-01T00:00:00.000Z',
      transferIntervalHours: 72, totalTransfers: 2, status: 'active', fishIds: ['fish-1'],
      tubs: [
        { id: 'tub-c', name: 'Tub 1', fishIds: [] },
        { id: 'tub-d', name: 'Tub 2', fishIds: [] },
      ],
      transfers: [
        { id: 'transfer-3', scheduledDate: '2026-09-04T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: true },
        { id: 'transfer-4', scheduledDate: '2026-09-07T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: false },
      ],
    },
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(reentered.fish[0].holdingSince, undefined);
});

test('a session can be rescheduled until its first transfer completes', () => {
  const action = actionSchema.parse({
    type: 'RESCHEDULE_SESSION',
    payload: { sessionId: 'session-1', startDate: '2026-08-22T06:00:00.000Z' },
  });

  const next = applyAction(state, action, { id: 'tech-1', role: 'technician' });
  assert.equal(next.sessions[0].startDate, '2026-08-22T06:00:00.000Z');
  assert.equal(next.sessions[0].transfers[0].scheduledDate, '2026-08-25T06:00:00.000Z');
  assert.equal(next.sessions[0].transfers[1].scheduledDate, '2026-08-28T06:00:00.000Z');
  validateStateIntegrity(next);
  assert.equal(roleCanRunAction('technician', 'RESCHEDULE_SESSION'), true);

  const started = completedFirstTransferState();
  assert.throws(
    () => applyAction(started, action, { id: 'tech-1', role: 'technician' }),
    /completed transfers cannot be rescheduled/
  );
});

test('cancelling a session preserves the record and frees its fish', () => {
  const action = actionSchema.parse({ type: 'CANCEL_SESSION', payload: 'session-1' });
  assert.equal(roleCanRunAction('technician', 'CANCEL_SESSION'), false);
  assert.equal(roleCanRunAction('manager', 'CANCEL_SESSION'), true);

  const next = applyAction(state, action, { id: 'mgr-1', role: 'manager' });
  assert.equal(next.sessions[0].status, 'cancelled');
  validateStateIntegrity(next);

  // The fish can enter a new session because only active sessions block enrollment
  const reused = applyAction(next, actionSchema.parse({
    type: 'ADD_SESSION',
    payload: {
      id: 'session-2', name: 'Retry', startDate: '2026-09-01T00:00:00.000Z',
      transferIntervalHours: 72, totalTransfers: 2, status: 'active', fishIds: ['fish-1'],
      tubs: [
        { id: 'tub-c', name: 'Tub 1', fishIds: [] },
        { id: 'tub-d', name: 'Tub 2', fishIds: [] },
      ],
      transfers: [
        { id: 'transfer-3', scheduledDate: '2026-09-04T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: true },
        { id: 'transfer-4', scheduledDate: '2026-09-07T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: false },
      ],
    },
  }), { id: 'mgr-1', role: 'manager' });
  assert.equal(reused.sessions.length, 2);

  // A cancelled session cannot be cancelled again or complete transfers
  assert.throws(() => applyAction(next, action, { id: 'mgr-1', role: 'manager' }), /Only active sessions/);
});

test('observation notes are appended with the acting staff member', () => {
  const action = actionSchema.parse({
    type: 'ADD_SESSION_NOTE',
    payload: {
      sessionId: 'session-1',
      note: { id: 'note-1', date: '2026-08-21T09:00:00.000Z', text: 'All fish eating well' },
    },
  });
  const next = applyAction(state, action, { id: 'tech-1', role: 'technician', username: 'quentin' });
  assert.deepEqual(next.sessions[0].observations, [{
    id: 'note-1', date: '2026-08-21T09:00:00.000Z', text: 'All fish eating well',
    byUserId: 'tech-1', byUsername: 'quentin',
  }]);
  validateStateIntegrity(next);
  assert.throws(() => applyAction(next, action, { id: 'tech-1', role: 'technician' }), /already exists/);
});

test('fish photos attach and detach by reference', () => {
  const photo = { id: '01234567-89ab-4cde-8f01-23456789abcd.jpg', addedDate: '2026-08-21T09:00:00.000Z' };
  const added = applyAction(state, actionSchema.parse({
    type: 'ADD_FISH_PHOTO',
    payload: { fishId: 'fish-1', photo },
  }), { id: 'tech-1', role: 'technician' });
  assert.deepEqual(added.fish[0].photos, [photo]);
  validateStateIntegrity(added);

  // Editing the fish keeps its photos
  const edited = applyAction(added, actionSchema.parse({
    type: 'UPDATE_FISH',
    payload: {
      id: 'fish-1', species: 'Yellow Tang', quantity: 1, ownerId: 'owner-1',
      status: 'alive', isPaid: true,
    },
  }), { id: 'mgr-1', role: 'manager' });
  assert.deepEqual(edited.fish[0].photos, [photo]);

  const removed = applyAction(added, actionSchema.parse({
    type: 'REMOVE_FISH_PHOTO',
    payload: { fishId: 'fish-1', photoId: photo.id },
  }), { id: 'tech-1', role: 'technician' });
  assert.equal(removed.fish[0].photos, undefined);
});
