import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { makeServer } from './server.mjs';

test('alur temuan, klaim, push, dan penyimpanan', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'kelangan-'));
  const file = join(dir, 'store.json');
  const codes = {
    finder: 'uji-penemu-2026',
    owner: 'uji-pemilik-2026',
    officer: 'uji-petugas-2026',
  };
  const calls = [];
  const server = makeServer({
    file,
    codes,
    fetcher: async (url, options) => {
      calls.push([url, JSON.parse(options.body)]);
      return new Response(
        JSON.stringify({
          data: url.endsWith('getReceipts')
            ? { 'ticket-uji': { status: 'ok' } }
            : [{ status: 'ok', id: 'ticket-uji' }],
        }),
      );
    },
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { force: true, recursive: true });
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;

  async function call(path, role, body, status = 200) {
    const r = await fetch(url + path, {
      headers: {
        Authorization: 'Bearer ' + codes[role],
        'Content-Type': 'application/json',
      },
      method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    assert.equal(r.status, status, path);
    return r.json();
  }

  await call('/health');
  await call('/session', '', undefined, 401);
  await call('/reports', 'owner', {}, 403);
  await call('/device', 'owner', {
    pushToken: 'ExpoPushToken[contoh_lab]',
  });

  const report = {
    id: 'contoh-draf',
    title: 'Kotak earbud',
    place: 'Ruang 201',
    note: '',
    coords: { latitude: -7.022145, longitude: 110.45912 },
    photo:
      'data:image/jpeg;base64,' +
      Buffer.from([255, 216, 255, 217]).toString('base64'),
  };

  await call('/reports', 'finder', { ...report, photo: 'bukan-foto' }, 400);
  await call('/reports', 'finder', { ...report, coords: { latitude: 999, longitude: 0 } }, 400);
  await call('/reports', 'finder', report);
  await call('/reports', 'finder', report);
  const ownerReports = await call('/reports', 'owner');
  assert.equal(ownerReports.reports.length, 1);
  assert.deepEqual(ownerReports.reports[0].coords, report.coords);

  const { claim } = await call('/claims', 'owner', {
    reportId: report.id,
    proof: 'Ada tanda kecil di dalam tutup.',
  });
  const path = '/claims/' + claim.id;
  assert.equal(claim.proof, undefined);
  assert.deepEqual(claim.coords, report.coords);
  await call(path, 'finder', undefined, 403);
  await call(path + '/decision', 'owner', { decision: 'approved' }, 403);

  const [a, b] = await Promise.all(
    [1, 2].map(() =>
      fetch(url + path + '/decision', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + codes.officer },
        body: JSON.stringify({ decision: 'approved' }),
      }),
    ),
  );
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);

  await call(path + '/notify', 'officer', {});
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1][0].data.id, claim.id);
  assert.equal((await call(path, 'owner')).claim.status, 'approved');

  const receipt = await call(path + '/receipt', 'officer', {});
  assert.equal(receipt.claim.pushStatus, 'diterima layanan push Android');
  assert.equal((await call('/reports', 'owner')).reports.length, 0);

  await call(path + '/collect', 'officer', {});
  assert.equal((await call(path, 'owner')).claim.status, 'collected');

  const reopened = makeServer({ file, codes });
  t.after(() => new Promise((resolve) => reopened.close(resolve)));
  reopened.listen(0, '127.0.0.1');
  await once(reopened, 'listening');
  const again = await fetch(
    'http://127.0.0.1:' + reopened.address().port + path,
    { headers: { Authorization: 'Bearer ' + codes.owner } },
  );
  assert.equal((await again.json()).claim.status, 'collected');
});
