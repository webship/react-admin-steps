// The accounts of the test app (data/accounts.json, read by server/server.mjs at each sign-in). No password is kept:
// each account has a scrypt hash and a stamp; a new stamp ends the sessions of the account.
//
//   node bin/accounts.mjs add <file>          <file>: {"password": "…", "accounts": [{"username", "email", "fullName", "role"}]}
//                                             (read, then deleted: keep it readable by its owner only)
//   node bin/accounts.mjs remove <name> …     removes the accounts named
//   node bin/accounts.mjs list                prints "account <username> <role>" per account
//
// DATA: the data folder (default ../data, beside server/).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(process.env.DATA || path.join(here, '..', 'data'));
const FILE = path.join(DATA, 'accounts.json');
const [command, ...args] = process.argv.slice(2);

function read() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return [];
  }
}

function write(list) {
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(list, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

if (command === 'add') {
  const input = args[0];
  if (!input) throw new Error('add needs the file of the accounts');
  const { password, accounts } = JSON.parse(fs.readFileSync(input, 'utf8'));
  fs.rmSync(input, { force: true });
  if (!password || !Array.isArray(accounts)) throw new Error('The file needs "password" and "accounts".');
  const names = new Set(accounts.map((a) => a.username));
  const list = read().filter((a) => !names.has(a.username));
  for (const a of accounts) {
    const salt = crypto.randomBytes(16);
    list.push({
      username: a.username,
      email: a.email,
      fullName: a.fullName || a.username,
      role: a.role,
      salt: salt.toString('hex'),
      hash: crypto.scryptSync(String(password), salt, 32).toString('hex'),
      stamp: crypto.randomBytes(8).toString('hex'),
    });
  }
  write(list);
  console.log(`Wrote ${accounts.length} accounts: ${[...names].join(', ')}`);
} else if (command === 'remove') {
  const names = new Set(args);
  const list = read();
  write(list.filter((a) => !names.has(a.username)));
  console.log(`Removed ${list.filter((a) => names.has(a.username)).length} accounts`);
} else if (command === 'list') {
  for (const a of read()) console.log(`account ${a.username} ${a.role}`);
} else {
  console.error('Usage: accounts.mjs add <file> | remove <name> … | list');
  process.exit(2);
}
