import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { createNotifier } from '../notifications.js';

async function seedSession(scheduledDate, finalDate = '2026-08-30T10:00:00.000Z') {
  const instance = createApp({
    databasePath: ':memory:',
    bootstrapAdmin: { username: 'admin', password: 'correct horse battery staple' },
    secureCookies: false,
  });
  const agent = request.agent(instance.app);
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'correct horse battery staple' });
  let revision = 0;
  const command = async (action) => {
    const response = await agent.post('/api/commands').send({ expectedRevision: revision, action });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    revision = response.body.revision;
  };
  await command({ type: 'ADD_OWNER', payload: { id: 'owner', name: 'Brett', color: '#123456' } });
  await command({
    type: 'ADD_FISH',
    payload: { id: 'fish', species: 'Yellow Tang', quantity: 1, ownerId: 'owner', status: 'alive', isPaid: false },
  });
  await command({
    type: 'ADD_SESSION',
    payload: {
      id: 'session', name: 'June Batch', startDate: '2026-08-24T10:00:00.000Z',
      transferIntervalHours: 72, totalTransfers: 2, status: 'active', fishIds: ['fish'],
      tubs: [
        { id: 'tub-a', name: 'Tub 1', fishIds: ['fish'] },
        { id: 'tub-b', name: 'Tub 2', fishIds: [] },
      ],
      transfers: [
        { id: 'transfer-1', scheduledDate, status: 'pending', hydrogenPeroxideBath: true },
        { id: 'transfer-2', scheduledDate: finalDate, status: 'pending', hydrogenPeroxideBath: false },
      ],
    },
  });
  return instance;
}

function fakeTelegram() {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return { ok: true, text: async () => '' };
  };
  return { calls, fetchImpl };
}

test('due-soon and overdue reminders send exactly once', async () => {
  const instance = await seedSession('2026-08-27T10:00:00.000Z');
  const { calls, fetchImpl } = fakeTelegram();
  try {
    const notifier = createNotifier(instance.db, {
      botToken: 'token', chatId: '42', leadHours: 3, digestHour: 23,
      timeZone: 'UTC', fetchImpl,
      now: () => new Date('2026-08-27T08:30:00.000Z'), // 1.5h before due
    });

    assert.equal(await notifier.checkNow(), 1);
    assert.match(calls[0].body.text, /June Batch/);
    assert.match(calls[0].body.text, /due at/);
    assert.match(calls[0].body.text, /H2O2/);
    assert.equal(calls[0].body.chat_id, '42');

    // Same tick again: no duplicate
    assert.equal(await notifier.checkNow(), 0);

    // Later the transfer becomes overdue: one more message
    assert.equal(await notifier.checkNow(new Date('2026-08-27T11:00:00.000Z')), 1);
    assert.match(calls[1].body.text, /OVERDUE/);
    assert.equal(await notifier.checkNow(new Date('2026-08-27T12:00:00.000Z')), 0);
  } finally {
    instance.close();
  }
});

test('the morning digest sends once per day after the digest hour', async () => {
  const instance = await seedSession('2026-08-27T15:00:00.000Z');
  const { calls, fetchImpl } = fakeTelegram();
  try {
    const notifier = createNotifier(instance.db, {
      botToken: 'token', chatId: '42', leadHours: 1, digestHour: 8, timeZone: 'UTC', fetchImpl,
    });

    // Before the digest hour: nothing
    assert.equal(await notifier.checkNow(new Date('2026-08-27T06:00:00.000Z')), 0);
    // After: one digest listing today's transfer
    assert.equal(await notifier.checkNow(new Date('2026-08-27T08:05:00.000Z')), 1);
    assert.match(calls[0].body.text, /morning digest/);
    assert.match(calls[0].body.text, /June Batch/);
    // Re-check the same day: no duplicate digest
    assert.equal(await notifier.checkNow(new Date('2026-08-27T09:00:00.000Z')), 0);
    // Next day the transfer is overdue: one overdue alert plus a digest flagging it
    assert.equal(await notifier.checkNow(new Date('2026-08-28T08:05:00.000Z')), 2);
    const texts = calls.map((call) => call.body.text);
    assert.ok(texts.some((text) => text.includes('OVERDUE') && !text.includes('digest')));
    const digests = texts.filter((text) => text.includes('morning digest'));
    assert.equal(digests.length, 2);
    assert.match(digests[1], /OVERDUE/);
  } finally {
    instance.close();
  }
});

test('a disabled notifier stays silent', async () => {
  const instance = await seedSession('2026-08-27T10:00:00.000Z');
  const { calls, fetchImpl } = fakeTelegram();
  try {
    const notifier = createNotifier(instance.db, { fetchImpl, timeZone: 'UTC' });
    assert.equal(notifier.enabled, false);
    assert.equal(await notifier.checkNow(new Date('2026-08-27T09:59:00.000Z')), 0);
    assert.equal(calls.length, 0);
  } finally {
    instance.close();
  }
});
