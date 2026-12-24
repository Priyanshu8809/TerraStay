'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { once } = require('node:events');
const { createServer } = require('../server');
const { cabins, today, nextOpening, shift } = require('../js/stay');

test('local server validates requests, recalculates price and keeps inquiries private', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'terrastay-'));
  const server = createServer(dir);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const post = (data, from = origin) => fetch(origin + '/api/inquiries', {
    method: 'POST', headers: { origin: from, 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const arrival = nextOpening(cabins[0], today(), 2);
  const trip = { id: 'wayanad', guests: 2, arrival, departure: shift(arrival, 2), addOns: [], total: 1 };
  const contact = { name: 'Demo Guest', email: 'demo.guest+stay@gmail.com', message: 'Test' };
  assert.equal((await post({ contact, trip })).status, 201);
  assert.equal((await post({ contact, trip: null })).status, 201);
  assert.equal((await post({ contact, trip: { ...trip, guests: -1 } })).status, 422);
  for (const guests of [0, 3]) {
    assert.equal((await post({ contact, trip: { ...trip, guests } })).status, 422);
  }
  for (const nights of [0, 15]) {
    assert.equal((await post({ contact, trip: { ...trip, departure: shift(arrival, nights) } })).status, 422);
  }
  for (const email of ['guest@example.com', 'guest@gmail.com.test', 'guest@sub.gmail.com']) {
    assert.equal((await post({ contact: { ...contact, email }, trip })).status, 422);
    assert.equal((await post({ contact: { ...contact, email }, trip: null })).status, 422);
  }
  const year = Number(today().slice(0, 4)) + 1;
  const extended = { ...trip, id: 'coorg', guests: 4, arrival: year + '-01-10', departure: year + '-01-24' };
  assert.equal((await post({ contact, trip: extended })).status, 201);
  const conflict = { ...extended, arrival: year + '-01-01', departure: year + '-01-09' };
  assert.equal((await post({ contact, trip: conflict })).status, 422);
  assert.equal((await post({ contact, trip: { ...conflict, alternatives: true } })).status, 201);
  for (const [arrival, departure] of [
    [year + '-12-30', (year + 1) + '-01-01'],
    [year + '-04-31', year + '-05-02'],
    [year + '-13-01', year + '-13-03'],
    [year + '-01-30', year + '-01-32']
  ]) {
    assert.equal((await post({ contact, trip: { ...trip, arrival, departure } })).status, 422);
  }
  assert.equal((await post({ contact: {}, trip })).status, 422);
  assert.equal((await post({ contact, trip }, 'https://example.org')).status, 403);
  assert.equal((await post({ text: 'x'.repeat(8193) })).status, 413);
  const data = await fs.readFile(path.join(dir, 'inquiries.jsonl'), 'utf8');
  const rows = data.trim().split('\n').map(row => JSON.parse(row));
  assert.equal(rows.length, 4);
  assert.equal(rows[0].stay.estimatedINR, 13650);
  assert.equal(rows[1].stay, null);
  assert.equal(rows[2].stay.guests, 4);
  assert.equal(rows[2].stay.estimatedINR, 114660);
  assert.equal(rows[3].stay.alternatives, true);
  assert.equal((await fetch(origin + '/.local/inquiries.jsonl')).status, 404);
});
