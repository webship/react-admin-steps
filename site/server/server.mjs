// The server of the test app: the built admin (app/dist) and its REST API under /api, in the dialect of the
// framework's simple REST data provider (ra-data-simple-rest): GET /api/posts?filter={…}&range=[0,9]&sort=["title","ASC"]
// answers the records with a Content-Range header; GET, PUT and DELETE /api/posts/<id>; POST /api/posts.
//
// Sign-in: POST /api/login {username, password} answers a signed token and the account (name, role). Every other call
// needs the token (401 without it). The accounts live in data/accounts.json, written by bin/accounts.mjs (scrypt hashes;
// no password is kept). Rules of the server (refusals answer 403 with a message):
//   administrator  reads and changes everything, and publishes posts;
//   editor         reads everything, changes posts and comments, and may not publish a post;
//   viewer         reads everything.
// (The admin shows the authors' pages to an administrator only.)
// A post title is unique: a second one answers 400 with the error of the field. A post titled
// "Webship test server failure" makes the server fail on purpose (500, no message): the fixture of the error steps.
//
// Node.js only (no package): PORT (3000), DIST (../app/dist), DATA (../data).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DIST = path.resolve(process.env.DIST || path.join(here, '..', 'app', 'dist'));
const DATA = path.resolve(process.env.DATA || path.join(here, '..', 'data'));
const DB_FILE = path.join(DATA, 'db.json');
const ACCOUNTS_FILE = path.join(DATA, 'accounts.json');
const SECRET_FILE = path.join(DATA, 'secret');
const RESOURCES = ['posts', 'comments', 'authors'];
const FAILURE_TITLE = 'Webship test server failure';

fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
if (!fs.existsSync(DB_FILE)) {
  fs.copyFileSync(path.join(here, 'seed.json'), DB_FILE);
}
if (!fs.existsSync(SECRET_FILE)) {
  fs.writeFileSync(SECRET_FILE, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
}
const secret = fs.readFileSync(SECRET_FILE, 'utf8').trim();
let db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));

function saveDb() {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(db, null, 2)}\n`);
  fs.renameSync(tmp, DB_FILE);
}

function accounts() {
  try {
    return JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

// The account of a request: a valid token of an account that still exists (removing an account ends its sessions).
function accountOf(req) {
  const match = /^Bearer (.+)\.(.+)$/.exec(req.headers.authorization || '');
  if (!match) return null;
  const mac = crypto.createHmac('sha256', secret).update(match[1]).digest('base64url');
  if (mac.length !== match[2].length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(match[2]))) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  return accounts().find((a) => a.username === payload.u && a.stamp === payload.s) || null;
}

function send(res, status, body, headers = {}) {
  const text = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      text += chunk;
      if (text.length > 1e6) reject(new Error('too large'));
    });
    req.on('end', () => {
      try {
        resolve(text ? JSON.parse(text) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function matches(record, filter) {
  return Object.entries(filter).every(([key, wanted]) => {
    if (key === 'q') {
      const needle = String(wanted).toLowerCase();
      return Object.values(record).some((v) => typeof v === 'string' && v.toLowerCase().includes(needle));
    }
    const value = record[key];
    if (Array.isArray(wanted)) return wanted.map(String).includes(String(value));
    if (Array.isArray(value)) return value.map(String).includes(String(wanted));
    return String(value) === String(wanted);
  });
}

function compare(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a ?? '').localeCompare(String(b ?? ''), 'en', { sensitivity: 'base', numeric: true });
}

function nextId(resource) {
  return db[resource].reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
}

// What an account may do with a resource; a refusal is the message the admin shows.
function refusal(account, resource, method, data) {
  const role = account.role;
  if (method === 'GET') return null;
  if (role === 'viewer') return `You may not change the ${resource}.`;
  if (resource === 'authors' && role !== 'administrator') return 'Only an administrator may change the authors.';
  if (resource === 'posts' && role !== 'administrator' && data && data.status === 'published') {
    return 'Only an administrator may publish a post.';
  }
  return null;
}

// The rules of a post: a title, unique.
function invalid(resource, data, id) {
  if (resource !== 'posts') return null;
  const title = String(data.title ?? '').trim();
  if (!title) return { title: 'A post needs a title.' };
  if (db.posts.some((p) => String(p.id) !== String(id) && String(p.title).toLowerCase() === title.toLowerCase())) {
    return { title: 'A post with this title exists.' };
  }
  return null;
}

async function api(req, res, parts, url) {
  if (parts[0] === 'login' && req.method === 'POST') {
    const { username = '', password = '' } = await readBody(req);
    const account = accounts().find((a) => a.username === username || a.email === username);
    const ok = account && crypto.timingSafeEqual(
      crypto.scryptSync(String(password), Buffer.from(account.salt, 'hex'), 32),
      Buffer.from(account.hash, 'hex'),
    );
    if (!ok) return send(res, 401, { message: 'Invalid username or password.' });
    return send(res, 200, {
      token: sign({ u: account.username, s: account.stamp }),
      identity: { id: account.username, fullName: account.fullName, role: account.role },
    });
  }
  const account = accountOf(req);
  if (!account) return send(res, 401, { message: 'Please log in.' });
  if (parts[0] === 'me' && req.method === 'GET') {
    return send(res, 200, { id: account.username, fullName: account.fullName, role: account.role });
  }
  const [resource, id] = parts;
  if (!RESOURCES.includes(resource)) return send(res, 404, { message: `No such resource: ${resource}.` });
  const data = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : null;
  const refused = refusal(account, resource, req.method, data);
  if (refused) return send(res, 403, { message: refused });

  if (req.method === 'GET' && id === undefined) {
    const filter = parseJson(url.searchParams.get('filter'), {});
    const [field, order] = parseJson(url.searchParams.get('sort'), ['id', 'ASC']);
    let rows = db[resource].filter((r) => matches(r, filter));
    rows = rows.slice().sort((a, b) => compare(a[field], b[field]) * (order === 'DESC' ? -1 : 1));
    const total = rows.length;
    const [start, end] = parseJson(url.searchParams.get('range'), [0, Math.max(total - 1, 0)]);
    const page = rows.slice(start, end + 1);
    const last = page.length ? start + page.length - 1 : start;
    return send(res, 200, page, {
      'Content-Range': `${resource} ${start}-${last}/${total}`,
      'Access-Control-Expose-Headers': 'Content-Range',
    });
  }
  const index = db[resource].findIndex((r) => String(r.id) === String(id));
  if (req.method === 'GET') {
    return index < 0 ? send(res, 404, { message: 'Not found.' }) : send(res, 200, db[resource][index]);
  }
  if (req.method === 'POST' && id === undefined) {
    if (resource === 'posts' && String(data.title ?? '').trim() === FAILURE_TITLE) {
      res.writeHead(500);
      return res.end();
    }
    const errors = invalid(resource, data);
    if (errors) return send(res, 400, { message: 'The post is not valid.', errors });
    const record = { ...data, id: nextId(resource) };
    db[resource].push(record);
    saveDb();
    return send(res, 201, record);
  }
  if (index < 0) return send(res, 404, { message: 'Not found.' });
  if (req.method === 'PUT') {
    if (resource === 'posts' && String(data.title ?? '').trim() === FAILURE_TITLE) {
      res.writeHead(500);
      return res.end();
    }
    const errors = invalid(resource, data, id);
    if (errors) return send(res, 400, { message: 'The post is not valid.', errors });
    db[resource][index] = { ...db[resource][index], ...data, id: db[resource][index].id };
    saveDb();
    return send(res, 200, db[resource][index]);
  }
  if (req.method === 'DELETE') {
    const [record] = db[resource].splice(index, 1);
    if (resource === 'posts') db.comments = db.comments.filter((c) => String(c.post_id) !== String(record.id));
    saveDb();
    return send(res, 200, record);
  }
  return send(res, 405, { message: 'Method not allowed.' });
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function serveFile(req, res, pathname) {
  let file = path.join(DIST, path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html');
  }
  const type = TYPES[path.extname(file)] || 'application/octet-stream';
  const cache = file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const parts = url.pathname.split('/').filter(Boolean).slice(1);
      return await api(req, res, parts, url);
    }
    return serveFile(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) send(res, 400, { message: 'Bad request.' });
    else res.end();
  }
});

server.listen(PORT, () => {
  console.log(`The test admin answers on port ${PORT} (${DIST}, data in ${DATA})`);
});
