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
