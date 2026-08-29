import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../app.js';

function buildTestApp() {
  return createApp({
    databasePath: ':memory:',
    bootstrapAdmin: { username: 'admin', password: 'correct horse battery staple' },
    secureCookies: false,
  });
}

test('data endpoint rejects unauthenticated requests', async () => {
  const { app, close } = buildTestApp();
  try {
    const response = await request(app).get('/api/data');
    assert.equal(response.status, 401);
    assert.deepEqual(response.body, { error: 'Authentication required' });
  } finally {
    close();
  }
});

test('bootstrap administrator rejects an unusably short password', () => {
  assert.throws(() => createApp({
    databasePath: ':memory:',
    bootstrapAdmin: { username: 'admin', password: 'short' },
    secureCookies: false,
  }), /at least 12 characters/);
});

test('bootstrap administrator can log in and read the versioned initial state', async () => {
  const { app, close } = buildTestApp();
  const agent = request.agent(app);
  try {
    const login = await agent
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'correct horse battery staple' });

    assert.equal(login.status, 200);
    assert.equal(login.body.user.username, 'admin');
    assert.equal(login.body.user.role, 'admin');

    const data = await agent.get('/api/data');
    assert.equal(data.status, 200);
    assert.equal(data.body.revision, 0);
    assert.deepEqual(data.body.state, {
      owners: [],
      fish: [],
      sessions: [],
      mortalityLog: [],
      fishSpecies: [],
    });
  } finally {
    close();
  }
});

test('record command commits atomically and rejects a stale revision', async () => {
  const { app, close } = buildTestApp();
  const agent = request.agent(app);
  try {
    await agent.post('/api/auth/login').send({
      username: 'admin',
      password: 'correct horse battery staple',
    });

    const add = await agent.post('/api/commands').send({
      expectedRevision: 0,
      action: {
        type: 'ADD_OWNER',
        payload: { id: 'owner-1', name: 'Eastwood', color: '#123456' },
      },
    });
    assert.equal(add.status, 200);
    assert.equal(add.body.revision, 1);
    assert.deepEqual(add.body.state.owners, [
      { id: 'owner-1', name: 'Eastwood', color: '#123456' },
    ]);

    const stale = await agent.post('/api/commands').send({
      expectedRevision: 0,
      action: {
        type: 'ADD_OWNER',
        payload: { id: 'owner-2', name: 'Stale update', color: '#abcdef' },
      },
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error, 'Revision conflict');
    assert.equal(stale.body.revision, 1);

    const data = await agent.get('/api/data');
    assert.deepEqual(data.body.state.owners.map((owner) => owner.id), ['owner-1']);
  } finally {
    close();
  }
});

test('administrator can create a viewer and viewer cannot mutate records', async () => {
  const { app, close, db } = buildTestApp();
  const admin = request.agent(app);
  const viewer = request.agent(app);
  try {
    await admin.post('/api/auth/login').send({
      username: 'admin',
      password: 'correct horse battery staple',
    });
    const created = await admin.post('/api/users').send({
      username: 'observer',
      password: 'another correct horse battery staple',
      role: 'viewer',
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.user.role, 'viewer');
    const listed = await admin.get('/api/users');
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.body.users.map((user) => user.username).sort(), ['admin', 'observer']);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM audit_log WHERE action = 'CREATE_USER'").get().count, 1);

    const login = await viewer.post('/api/auth/login').send({
      username: 'observer',
      password: 'another correct horse battery staple',
    });
    assert.equal(login.status, 200);

    const denied = await viewer.post('/api/commands').send({
      expectedRevision: 0,
      action: {
        type: 'ADD_OWNER',
        payload: { id: 'owner-1', name: 'Forbidden', color: '#123456' },
      },
    });
    assert.equal(denied.status, 403);
  } finally {
    close();
  }
});

test('legacy JSON is imported once into SQLite and retained as a backup', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'ttm-migration-'));
  const legacyPath = path.join(directory, 'ttm-data.json');
  const databasePath = path.join(directory, 'ttm.sqlite');
  writeFileSync(legacyPath, JSON.stringify({
    owners: [{ id: 'owner-1', name: 'Legacy owner', color: '#112233' }],
    fish: [{ id: 'fish-1', species: 'Legacy tang', quantity: 2, ownerId: 'owner-1' }],
    sessions: [],
    mortalityLog: [],
    fishSpecies: [],
  }));

  const { app, close } = createApp({
    databasePath,
    legacyDataPath: legacyPath,
    bootstrapAdmin: { username: 'admin', password: 'correct horse battery staple' },
    secureCookies: false,
  });
  const agent = request.agent(app);
  try {
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'correct horse battery staple' });
    const data = await agent.get('/api/data');
    assert.equal(data.body.state.owners[0].name, 'Legacy owner');
    assert.deepEqual(data.body.state.fish[0], {
      id: 'fish-1', species: 'Legacy tang', quantity: 2, initialQuantity: 2,
      ownerId: 'owner-1', status: 'alive', isPaid: false,
    });
    assert.equal(existsSync(`${legacyPath}.migrated-backup`), true);
  } finally {
    close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('logout invalidates the server-side session', async () => {
  const { app, close } = buildTestApp();
  const agent = request.agent(app);
  try {
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'correct horse battery staple' });
    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.username, 'admin');

    const logout = await agent.post('/api/auth/logout');
    assert.equal(logout.status, 204);
    assert.equal((await agent.get('/api/data')).status, 401);
  } finally {
    close();
  }
});

test('security headers are set and cross-origin writes are rejected', async () => {
  const { app, close } = buildTestApp();
  try {
    const get = await request(app).get('/api/data');
    assert.equal(get.headers['x-content-type-options'], 'nosniff');

    const crossOrigin = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ username: 'admin', password: 'correct horse battery staple' });
    assert.equal(crossOrigin.status, 403);
    assert.equal(crossOrigin.body.error, 'Cross-origin request rejected');
  } finally {
    close();
  }
});

test('intake through audited transfer works end to end through the command API', async () => {
  const { app, close, db } = buildTestApp();
  const agent = request.agent(app);
  let revision = 0;
  const command = async (action) => {
    const response = await agent.post('/api/commands').send({ expectedRevision: revision, action });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    revision = response.body.revision;
    return response.body.state;
  };

  try {
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'correct horse battery staple' });
    await command({ type: 'ADD_OWNER', payload: { id: 'owner', name: 'Customer', color: '#123456' } });
    await command({
      type: 'ADD_FISH',
      payload: {
        id: 'fish', species: 'Yellow Tang', quantity: 1, ownerId: 'owner',
        status: 'alive', isPaid: false,
      },
    });
    await command({
      type: 'ADD_SESSION',
      payload: {
        id: 'session', name: 'Intake', startDate: '2026-08-20T00:00:00.000Z',
        transferIntervalHours: 72, totalTransfers: 2, status: 'active', fishIds: ['fish'],
        tubs: [
          { id: 'source', name: 'Source', fishIds: ['fish'] },
          { id: 'destination', name: 'Destination', fishIds: [] },
        ],
        transfers: [
          { id: 'transfer-1', scheduledDate: '2026-08-23T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: false },
          { id: 'transfer-2', scheduledDate: '2026-08-26T00:00:00.000Z', status: 'pending', hydrogenPeroxideBath: false },
        ],
      },
    });
    const state = await command({
      type: 'COMPLETE_TRANSFER',
      payload: {
        sessionId: 'session', transferId: 'transfer-1', actualStartDate: '2026-08-23T00:01:00.000Z',
        movements: [{ fishId: 'fish', sourceTubId: 'source', destinationTubId: 'destination' }],
        checklist: { destinationReady: true, parametersMatched: true, equipmentReady: true },
      },
    });

    assert.deepEqual(state.sessions[0].tubs[1].fishIds, ['fish']);
    assert.equal(state.sessions[0].transfers[0].status, 'completed');
    assert.equal(state.fish[0].initialQuantity, 1);

    // The final transfer records an exit outcome instead of a tub movement.
    const finished = await command({
      type: 'COMPLETE_TRANSFER',
      payload: {
        sessionId: 'session', transferId: 'transfer-2', actualStartDate: '2026-08-26T00:01:00.000Z',
        outcomes: [{ fishId: 'fish', outcome: 'holding' }],
      },
    });
    assert.equal(finished.sessions[0].status, 'completed');
    assert.equal(finished.fish[0].status, 'alive');
    assert.equal(finished.fish[0].holdingSince, '2026-08-26T00:01:00.000Z');
    assert.deepEqual(finished.sessions[0].tubs.map((tub) => tub.fishIds), [[], []]);

    const auditActions = db.prepare('SELECT action FROM audit_log ORDER BY id').all().map((row) => row.action);
    assert.deepEqual(auditActions, ['ADD_OWNER', 'ADD_FISH', 'ADD_SESSION', 'COMPLETE_TRANSFER', 'COMPLETE_TRANSFER']);
  } finally {
    close();
  }
});

test('activity feed returns audited commands with the acting username', async () => {
  const { app, close } = buildTestApp();
  const agent = request.agent(app);
  try {
    assert.equal((await request(app).get('/api/activity')).status, 401);

    await agent.post('/api/auth/login').send({
      username: 'admin',
      password: 'correct horse battery staple',
    });
    await agent.post('/api/commands').send({
      expectedRevision: 0,
      action: { type: 'ADD_OWNER', payload: { id: 'owner-1', name: 'Eastwood', color: '#123456' } },
    });
    await agent.post('/api/commands').send({
      expectedRevision: 1,
      action: {
        type: 'ADD_FISH',
        payload: {
          id: 'fish-1', species: 'Yellow Tang', quantity: 1, ownerId: 'owner-1',
          status: 'alive', isPaid: false, addedDate: '2026-08-25T00:00:00.000Z',
        },
      },
    });

    const activity = await agent.get('/api/activity');
    assert.equal(activity.status, 200);
    assert.equal(activity.body.entries.length, 2);
    const [latest, first] = activity.body.entries;
    assert.equal(latest.action, 'ADD_FISH');
    assert.equal(latest.actorUsername, 'admin');
    assert.equal(latest.details.species, 'Yellow Tang');
    assert.equal(first.action, 'ADD_OWNER');
  } finally {
    close();
  }
});

test('fish photos upload, serve, refuse deletion while attached, then delete', async () => {
  const { app, close } = buildTestApp();
  const agent = request.agent(app);
  try {
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'correct horse battery staple' });
    await agent.post('/api/commands').send({
      expectedRevision: 0,
      action: { type: 'ADD_OWNER', payload: { id: 'owner', name: 'Brett', color: '#123456' } },
    });
    await agent.post('/api/commands').send({
      expectedRevision: 1,
      action: {
        type: 'ADD_FISH',
        payload: { id: 'fish', species: 'Yellow Tang', quantity: 1, ownerId: 'owner', status: 'alive', isPaid: false },
      },
    });

    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    const uploaded = await agent.post('/api/photos').set('Content-Type', 'image/jpeg').send(bytes);
    assert.equal(uploaded.status, 201);
    const photoId = uploaded.body.photoId;
    assert.match(photoId, /\.jpg$/);

    const attach = await agent.post('/api/commands').send({
      expectedRevision: 2,
      action: {
        type: 'ADD_FISH_PHOTO',
        payload: { fishId: 'fish', photo: { id: photoId, addedDate: '2026-08-29T00:00:00.000Z' } },
      },
    });
    assert.equal(attach.status, 200);
    assert.deepEqual(attach.body.state.fish[0].photos.map((photo) => photo.id), [photoId]);

    const served = await agent.get(`/api/photos/${photoId}`);
    assert.equal(served.status, 200);
    assert.deepEqual(served.body, bytes);

    // Deletion refuses while a fish still references the photo
    assert.equal((await agent.delete(`/api/photos/${photoId}`)).status, 409);

    await agent.post('/api/commands').send({
      expectedRevision: 3,
      action: { type: 'REMOVE_FISH_PHOTO', payload: { fishId: 'fish', photoId } },
    });
    assert.equal((await agent.delete(`/api/photos/${photoId}`)).status, 204);
    assert.equal((await agent.get(`/api/photos/${photoId}`)).status, 404);

    // Traversal-shaped ids are rejected
    assert.equal((await agent.get('/api/photos/..%2Fttm.sqlite')).status, 400);
  } finally {
    close();
  }
});
