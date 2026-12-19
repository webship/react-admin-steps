// What the test app holds, one line each, to compare two runs of a suite: the accounts, the number of records of
// each resource, and a hash of the records (a run must leave the data as it found it).
// DATA: the data folder (default ../data, beside server/).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(process.env.DATA || path.join(here, '..', 'data'));
let accounts = [];
try {
  accounts = JSON.parse(fs.readFileSync(path.join(DATA, 'accounts.json'), 'utf8'));
} catch {
  // no accounts yet
}
for (const a of accounts.slice().sort((x, y) => x.username.localeCompare(y.username))) {
  console.log(`account ${a.username} ${a.role}`);
}
const db = JSON.parse(fs.readFileSync(path.join(DATA, 'db.json'), 'utf8'));
for (const name of Object.keys(db).sort()) {
  const rows = db[name].slice().sort((x, y) => Number(x.id) - Number(y.id));
  const hash = crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16);
  console.log(`${name} ${rows.length} ${hash}`);
}
