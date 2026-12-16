import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const sendUrl = 'https://exp.host/--/api/v2/push/send';
const receiptUrl = 'https://exp.host/--/api/v2/push/getReceipts';
const roles = ['finder', 'owner', 'officer'];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireCondition(ok, status, message) {
  if (!ok) throw new HttpError(status, message);
}

function value(text, limit, label, min = 1) {
  const clean = typeof text === 'string' ? text.trim() : '';
  requireCondition(
    clean.length >= min && clean.length <= limit,
    400,
    label + ' harus berisi ' + min + '-' + limit + ' karakter.',
  );
  return clean;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  let tooLarge = false;
  for await (const part of req) {
    size += part.length;
    if (size > 2_050_000) tooLarge = true;
    if (!tooLarge) chunks.push(part);
  }
  requireCondition(!tooLarge, 413, 'Ukuran permintaan terlalu besar.');
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') {
      throw Error();
    }
    return parsed;
  } catch {
    throw new HttpError(400, 'Kirim objek JSON yang valid.');
  }
}

function validatePhoto(photo) {
  const prefix = 'data:image/jpeg;base64,';
  requireCondition(
    typeof photo === 'string' &&
      photo.startsWith(prefix) &&
      photo.length <= 2_000_030,
    400,
    'Foto harus JPEG dengan ukuran maksimal 1,5 MB.',
  );
  const encoded = photo.slice(prefix.length);
  requireCondition(
    /^[A-Za-z0-9+/]+={0,2}$/.test(encoded),
    400,
    'Foto tidak valid.',
  );
  const bytes = Buffer.from(encoded, 'base64');
  requireCondition(
    bytes.length <= 1_500_000 && bytes[0] === 255 && bytes[1] === 216,
    400,
    'Foto bukan JPEG yang dikenali.',
  );
}

function validateCoords(coords) {
  if (coords === undefined || coords === null) return null;
  requireCondition(
    typeof coords === 'object' && !Array.isArray(coords),
    400,
    'Koordinat GPS tidak valid.',
  );
  const latitude = Number(coords.latitude);
  const longitude = Number(coords.longitude);
  requireCondition(
    Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180,
    400,
    'Koordinat GPS berada di luar rentang yang valid.',
  );
  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

export function makeServer({ file, codes, accessToken, fetcher = fetch }) {
  requireCondition(
    roles.every((role) => codes[role]?.length >= 12) &&
      new Set(Object.values(codes)).size === roles.length,
    500,
    'Tentukan tiga kode berbeda, masing-masing minimal 12 karakter.',
  );

  let state = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : { reports: [], claims: [], ownerToken: '' };
  const inFlight = new Set();

  function update(edit) {
    const next = structuredClone(state);
    edit(next);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + '.tmp', JSON.stringify(next, null, 2));
    renameSync(file + '.tmp', file);
    state = next;
  }

  function claimView(claim, role) {
    const report = state.reports.find((item) => item.id === claim.reportId);
    const view = {
      id: claim.id,
      reportId: report.id,
      title: report.title,
      place: report.place,
      coords: report.coords || null,
      status: claim.status,
    };
    return role === 'officer'
      ? {
          ...view,
          proof: claim.proof,
          ticket: claim.ticket,
          pushStatus: claim.pushStatus,
        }
      : view;
  }

  async function callExpo(url, body) {
    const response = await fetcher(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(9000),
    });
    const json = await response.json();
    if (!response.ok || json.errors?.length) {
      throw new Error('Expo menolak permintaan.');
    }
    return json.data;
  }

  async function notify(id) {
    const claim = state.claims.find((item) => item.id === id);
    if (claim.ticket || inFlight.has(id)) return;
    if (!state.ownerToken) {
      update((store) => {
        store.claims.find((item) => item.id === id).pushStatus =
          'HP belum terdaftar';
      });
      return;
    }
    inFlight.add(id);
    const target = state.ownerToken;
    let ticket;
    let status;
    try {
      const raw = await callExpo(sendUrl, [
        {
          to: target,
          title: 'Klaim disetujui',
          body: 'Barang siap diambil. Ketuk untuk membuka detail.',
          channelId: 'klaim',
          data: { kind: 'claim', id },
        },
      ]);
      const result = Array.isArray(raw) ? raw[0] : raw;
      if (result?.status === 'ok' && result.id) {
        ticket = result.id;
        status = 'permintaan diterima Expo';
      } else {
        status =
          'gagal: ' + (result?.details?.error || 'periksa konfigurasi push');
      }
    } catch {
      status = 'pengiriman gagal atau belum terkonfirmasi';
    } finally {
      inFlight.delete(id);
    }
    update((store) => {
      const current = store.claims.find((item) => item.id === id);
      current.ticket = ticket || null;
      current.pushStatus = status;
    });
  }

  async function checkReceipt(id) {
    const claim = state.claims.find((item) => item.id === id);
    requireCondition(Boolean(claim.ticket), 409, 'Belum ada tiket pengiriman.');
    let status;
    try {
      const result = (
        await callExpo(receiptUrl, { ids: [claim.ticket] })
      )?.[claim.ticket];
      if (!result) status = 'tanda terima belum tersedia';
      else if (result.status === 'ok') status = 'diterima layanan push Android';
      else {
        status =
          'gagal: ' + (result.details?.error || 'periksa tanda terima');
      }
    } catch {
      throw new HttpError(502, 'Tanda terima tidak dapat diperiksa sekarang.');
    }
    update((store) => {
      store.claims.find((item) => item.id === id).pushStatus = status;
    });
  }

  async function route(req) {
    const path = new URL(req.url, 'http://localhost').pathname;
    const method = req.method;
    if (method === 'GET' && path === '/health') return { ok: true };

    const authorization = req.headers.authorization || '';
    const role = roles.find(
      (item) => authorization === 'Bearer ' + codes[item],
    );
    requireCondition(role, 401, 'Kode peran tidak sesuai.');
    if (method === 'GET' && path === '/session') return { role };

    if (method === 'POST' && path === '/device') {
      requireCondition(role === 'owner', 403, 'Pakai kode pemilik.');
      const body = await readJson(req);
      requireCondition(
        typeof body.pushToken === 'string' &&
          /^(Expo|Exponent)PushToken\[[A-Za-z0-9_+=/-]{5,180}\]$/.test(
            body.pushToken,
          ),
        400,
        'Expo push token tidak valid.',
      );
      update((store) => {
        store.ownerToken = body.pushToken;
      });
      return { ok: true };
    }

    if (method === 'GET' && path === '/reports') {
      const reports =
        role === 'owner'
          ? state.reports.filter((item) => item.status === 'posted')
          : state.reports;
      return {
        reports: reports.map((item) => ({
          id: item.id,
          title: item.title,
          place: item.place,
          note: item.note,
          coords: item.coords || null,
          status: item.status,
          ...(role === 'owner' ? { photo: item.photo } : {}),
        })),
      };
    }

    if (method === 'POST' && path === '/reports') {
      requireCondition(role === 'finder', 403, 'Pakai kode penemu.');
      const body = await readJson(req);
      const id = value(body.id, 60, 'ID laporan');
      requireCondition(/^[A-Za-z0-9-]+$/.test(id), 400, 'ID laporan tidak valid.');
      let report = state.reports.find((item) => item.id === id);
      if (!report) {
        validatePhoto(body.photo);
        report = {
          id,
          title: value(body.title, 80, 'Nama barang'),
          place: value(body.place, 100, 'Lokasi'),
          note: value(body.note, 300, 'Catatan', 0),
          coords: validateCoords(body.coords),
          photo: body.photo,
          status: 'posted',
        };
        update((store) => {
          store.reports.unshift(report);
        });
      }
      return { report: { id: report.id, title: report.title } };
    }

    if (method === 'GET' && path === '/claims') {
      requireCondition(
        role !== 'finder',
        403,
        'Daftar klaim untuk pemilik dan petugas.',
      );
      return { claims: state.claims.map((item) => claimView(item, role)) };
    }

    if (method === 'POST' && path === '/claims') {
      requireCondition(role === 'owner', 403, 'Pakai kode pemilik.');
      const body = await readJson(req);
      const report = state.reports.find((item) => item.id === body.reportId);
      requireCondition(report, 404, 'Laporan tidak ditemukan.');
      let claim = state.claims.find((item) => item.reportId === report.id);
      if (!claim) {
        requireCondition(
          report.status === 'posted',
          409,
          'Barang tidak bisa diklaim.',
        );
        claim = {
          id: randomUUID(),
          reportId: report.id,
          status: 'pending',
          proof: value(body.proof, 300, 'Ciri pembeda', 5),
          ticket: null,
        };
        update((store) => {
          store.claims.unshift(claim);
        });
      }
      return { claim: claimView(claim, role) };
    }

    const matched = path.match(
      /^\/claims\/([A-Za-z0-9-]+)(?:\/(decision|collect|notify|receipt))?$/,
    );
    if (matched) {
      requireCondition(
        role !== 'finder',
        403,
        'Detail untuk pemilik dan petugas.',
      );
      const [, id, action] = matched;
      let claim = state.claims.find((item) => item.id === id);
      requireCondition(claim, 404, 'Klaim tidak ditemukan.');
      if (method === 'GET' && !action) {
        return { claim: claimView(claim, role) };
      }
      requireCondition(
        role === 'officer' && method === 'POST',
        403,
        'Aksi khusus petugas.',
      );

      if (action === 'decision') {
        const { decision } = await readJson(req);
        claim = state.claims.find((item) => item.id === id);
        requireCondition(
          ['approved', 'rejected'].includes(decision),
          400,
          'Keputusan tidak valid.',
        );
        requireCondition(
          claim.status === 'pending',
          409,
          'Klaim sudah diputuskan.',
        );
        update((store) => {
          store.claims.find((item) => item.id === id).status = decision;
          if (decision === 'approved') {
            store.reports.find((item) => item.id === claim.reportId).status =
              'reserved';
          }
        });
        if (decision === 'approved') await notify(id);
      } else if (action === 'collect') {
        requireCondition(
          claim.status === 'approved',
          409,
          'Klaim belum disetujui.',
        );
        update((store) => {
          store.claims.find((item) => item.id === id).status = 'collected';
          store.reports.find((item) => item.id === claim.reportId).status =
            'collected';
        });
      } else if (action === 'notify') {
        requireCondition(
          claim.status === 'approved',
          409,
          'Klaim belum disetujui.',
        );
        await notify(id);
      } else if (action === 'receipt') {
        await checkReceipt(id);
      } else {
        throw new HttpError(404, 'Alamat tidak ditemukan.');
      }

      return {
        claim: claimView(
          state.claims.find((item) => item.id === id),
          role,
        ),
      };
    }

    throw new HttpError(404, 'Alamat tidak ditemukan.');
  }

  return createServer(async (req, res) => {
    let status = 200;
    let body;
    try {
      body = await route(req);
    } catch (err) {
      status = err instanceof HttpError ? err.status : 500;
      body = {
        error:
          status === 500 ? 'Kesalahan penyimpanan di server.' : err.message,
      };
      if (status === 500) console.error(err.message);
    }
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(body));
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const codes = {
    finder: process.env.TEMU_FINDER_CODE,
    owner: process.env.TEMU_OWNER_CODE,
    officer: process.env.TEMU_OFFICER_CODE,
  };
  const server = makeServer({
    file: resolve('server/data/store.json'),
    codes,
    accessToken: process.env.EXPO_ACCESS_TOKEN,
  });
  const port = Number(process.env.TEMU_PORT || 8787);
  const host = process.env.TEMU_HOST || '127.0.0.1';
  server.listen(port, host, () =>
    console.log('Kelangan API: ' + host + ':' + port),
  );
}
