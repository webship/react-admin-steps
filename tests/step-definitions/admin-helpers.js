'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions and no hooks. It holds the
// plumbing the steps use and that a project can require for its own steps:
// the wait budget, the users registry and the session cache, the admin's own
// loading signal, and the parts of the page every admin of the framework has
// (the app bar, the menu, the list, the form, the notification, the dialog).
//
// The admin is a single page: a page load is only the start, and each list,
// form or change asks its server afterwards. Every wait reads the loading
// indicator of the app bar, which the admin shows while any request of the
// page runs (`.app-loader`, beside the "Refresh" button), instead of a fixed
// sleep or the network going quiet. A change that can still be undone waits in
// its notification (the one with "Undo") and reaches the server when that
// notification closes.
//
// Everything builds on webship-js's own helpers (`gotoUrl`, `friendly`) so the
// steps fail the way the core webship-js steps do.

const { gotoUrl, friendly } = require('webship-js/tests/step-definitions/webship');

/**
 * The per-assertion wait budget: `minWaitTime.page` from cucumber.js, at least
 * 10 seconds. Kept below webship-js's 45 second step timeout.
 *
 * @param {object} world
 * @returns {number}
 */
function budget(world) {
  return Math.max((world && world.minWaitTime && world.minWaitTime.page) || 0, 10000);
}

/** White space collapsed and trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
}

/** A list for an error message: `"a", "b", "c"` or `(none)`. */
function listed(values) {
  const items = [...new Set((values || []).map(clean).filter(Boolean))];
  return items.length ? items.map((item) => `"${item}"`).join(', ') : '(none)';
}

/** The same text, letter case and white space aside. */
function same(a, b) {
  return clean(a).toLowerCase() === clean(b).toLowerCase();
}

/** The site root without a trailing slash. */
function siteRoot(world) {
  return String(world.launchUrl || (world.parameters && world.parameters.launchUrl) || '').replace(/\/+$/, '');
}

/** Join the site root and a path with exactly one slash. Absolute URLs pass through. */
function siteUrl(world, url) {
  if (!url) return siteRoot(world) + '/';
  if (/^https?:\/\//i.test(url)) return url;
  return siteRoot(world) + '/' + String(url).replace(/^\/+/, '');
}

/** Whether the browser shows a page of the site under test. */
function onSite(world) {
  try {
    return new URL(world.page.url()).origin === new URL(siteUrl(world, '/')).origin;
  } catch {
    return false;
  }
}

/**
 * Poll `read` until `check` accepts its value, at most `timeout` ms (the
 * budget by default); then throw the friendly error `explain` builds from the
 * last value.
 */
async function eventually(world, read, check, explain, timeout) {
  const deadline = Date.now() + (timeout || budget(world));
  let value;
  for (;;) {
    value = await read();
    if (check(value)) return value;
    if (Date.now() > deadline) throw friendly(explain(value));
    await world.page.waitForTimeout(100);
  }
}

// ---------------------------------------------------------------------------
// The admin in the page
// ---------------------------------------------------------------------------

const NOT_THE_ADMIN = 'Open a page of the admin first (I go to the homepage), and check launchUrl in cucumber.js.';

/**
 * What the page shows, read in the page: the login form, the layout of the
 * admin (its app bar with the account button), whether a request runs (the
 * loading indicator), the title of the app bar, and the account button's text.
 */
async function pageState(page) {
  return page.evaluate(() => {
    const visible = (el) => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const password = [...document.querySelectorAll('input[type=password]')].find(visible);
    const profile = document.querySelector('.RaUserMenu-userButton, header button[aria-label="Profile"]');
    const refresh = document.querySelector('header .RaLoadingIndicator-loadedIcon, header button[aria-label="Refresh"]');
    const title = document.querySelector('#react-admin-title');
    return {
      login: !!password && !profile,
      layout: !!refresh || !!profile,
      loading: !!document.querySelector('.app-loader'),
      skeleton: !!document.querySelector('#main-content .MuiSkeleton-root, #main-content [class*="Loading"] .MuiCircularProgress-root'),
      title: title ? title.innerText : '',
      account: profile ? profile.innerText : '',
      hash: location.hash,
    };
  }).catch(() => null);
}

/**
 * Wait until the page shows the admin (its layout or its login form) and no
 * request of the page runs: the loading indicator of the app bar is gone, and
 * stays gone a moment (a list asks for its references after its records).
 */
async function settled(world, timeout) {
  let quiet = 0;
  return eventually(world, () => pageState(world.page), (s) => {
    if (s && (s.login || (s.layout && !s.loading && !s.skeleton))) quiet += 1;
    else quiet = 0;
    return quiet >= 3;
  }, (s) => ({
    message: !s || (!s.login && !s.layout)
      ? `The page ${world.page.url()} shows no admin: no login form, and no app bar with its account button and its "Refresh" button.`
      : `The admin is still loading on ${world.page.url()}: its loading indicator did not go away.`,
    hint: !s || (!s.login && !s.layout) ? NOT_THE_ADMIN : 'The admin waits on its server: check that the API answers (the browser console and the server log show a failing request).',
  }), timeout);
}

/** Open the home page of the admin when the browser is not on a page of it, and wait for it. */
async function onAdmin(world) {
  if (!onSite(world)) await gotoUrl(world.page, siteUrl(world, '/'));
  return settled(world);
}

// ---------------------------------------------------------------------------
// The users registry and the session
// ---------------------------------------------------------------------------

/** An account of the users registry (`worldParameters.users`), by its handle. */
function resolveUser(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const entry = users[handle];
  if (!entry) {
    throw friendly({
      message: `The user "${handle}" is not in the users registry. Known users: ${Object.keys(users).join(', ') || '(none)'}.`,
      hint: `Add it to worldParameters.users in cucumber.js: users: { ${handle}: { username: '${handle}', name: '…', password: process.env.CMS_${String(handle).toUpperCase()}_PASSWORD } }. The account itself is created once by the build of the app, never by a feature.`,
    });
  }
  if (!entry.username || !entry.password) {
    throw friendly({
      message: `The user "${handle}" has no ${entry.password ? 'user name' : 'password'} in the users registry.`,
      hint: `Set worldParameters.users.${handle}.username and .password in cucumber.js, from environment variables.`,
    });
  }
  return { handle, username: entry.username, name: entry.name || entry.username, password: entry.password };
}

/**
 * The sessions of the run, by site and handle: what the login left in the
 * browser (the local storage entries of the session, and the cookies). A
 * scenario that logs in as an account that logged in before puts them back
 * instead of sending the password again. The admin's own preferences (its
 * store: list filters, theme, language) are not kept: each scenario starts
 * with the admin's defaults.
 */
const SESSIONS = new Map();

function sessionKey(world, handle) {
  return `${siteRoot(world)}|${handle}`;
}

function forgetSession(world, handle) {
  SESSIONS.delete(sessionKey(world, handle));
}

/** The login form of the page: its user name field, its password field and its button. */
async function loginForm(world) {
  const page = world.page;
  const password = page.locator('input[type=password]:visible').first();
  const form = page.locator('form', { has: password }).first();
  const username = form.locator('input[name=username], input[name=email], input[type=email], input[autocomplete=username]').first();
  const submit = form.locator('button[type=submit]').first();
  return { form, username, password, submit };
}

/** Send the login form with a user name and a password, and wait for the admin's answer. */
async function submitLogin(world, username, password) {
  const page = world.page;
  const state = await settled(world);
  if (!state.login) {
    if (state.layout) await logOut(world);
    else await gotoUrl(page, siteUrl(world, '/'));
    await eventually(world, () => pageState(page), (s) => s && s.login, () => ({
      message: `The admin shows no login form on ${page.url()}.`,
      hint: NOT_THE_ADMIN,
    }));
  }
  const fields = await loginForm(world);
  await fields.username.fill(username);
  await fields.password.fill(password);
  await fields.submit.click();
  // The answer: the layout of the admin, or a notification of the refusal.
  await eventually(world, async () => ({ s: await pageState(page), n: await notifications(world) }),
    (v) => v.s && ((v.s.layout && !v.s.login) || v.n.length > 0), () => ({
      message: 'The login form got no answer: neither the admin nor a notification showed.',
      hint: 'Check that the server of the admin answers its login request.',
    }));
  return settled(world);
}

/** Log in as an account of the users registry: its session when the run kept one, else through the login form. */
async function logInAs(world, handle) {
  const user = resolveUser(world, handle);
  const page = world.page;
  const key = sessionKey(world, handle);
  if (!onSite(world)) await gotoUrl(page, siteUrl(world, '/'));
  const kept = SESSIONS.get(key);
  if (kept) {
    await page.context().addCookies(kept.cookies).catch(() => {});
    await page.evaluate((entries) => {
      localStorage.clear();
      for (const [k, v] of entries) localStorage.setItem(k, v);
    }, kept.storage);
    await gotoUrl(page, siteUrl(world, '/'));
    const state = await settled(world);
    if (state.layout && !state.login && same(state.account, user.name)) return;
    SESSIONS.delete(key);
  }
  const state = await submitLogin(world, user.username, user.password);
  if (!state.layout || state.login) {
    const said = await notifications(world);
    throw friendly({
      message: `The login form refused "${handle}" (${user.username})${said.length ? `: ${listed(said.map((n) => n.text))}` : ''}.`,
      hint: 'Check the user name and the password of the account in worldParameters.users, and that the build of the app created the account.',
    });
  }
  SESSIONS.set(key, {
    cookies: await page.context().cookies(),
    storage: await page.evaluate(() => Object.keys(localStorage).filter((k) => !/^RaStore\./.test(k)).map((k) => [k, localStorage.getItem(k)])),
  });
}

/** "Logout" in the account menu of the app bar, then the login form. */
async function logOut(world) {
  const page = world.page;
  await settled(world);
  const profile = page.locator('.RaUserMenu-userButton, header button[aria-label="Profile"]').first();
  if (!(await profile.count())) {
    throw friendly({ message: 'Nobody is logged in: the app bar has no account button.', hint: 'Log in first (Given I am a logged in user with the "editor" user).' });
  }
  await profile.click();
  await page.locator('[role=menu] .logout, [role=menu] [role=menuitem]:has-text("Logout")').first().click();
  await eventually(world, () => pageState(page), (s) => s && s.login, () => ({
    message: 'After "Logout" the admin did not show its login form.',
    hint: 'Check the logout of the admin (its auth provider).',
  }));
}

// ---------------------------------------------------------------------------
// Notifications and the confirmation dialog
// ---------------------------------------------------------------------------

/** The notifications the page shows: their text (without their buttons), their kind, and their buttons. */
async function notifications(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('.MuiSnackbar-root [role=alert], [role=alert].MuiSnackbarContent-root')]
    .filter((el, i, all) => all.indexOf(el) === i && (el.offsetWidth || el.offsetHeight))
    .map((el) => {
      const message = el.querySelector('.MuiSnackbarContent-message') || el;
      const kind = (String(el.className).match(/RaNotification-(error|warning|success|info)/) || [])[1] || 'info';
      return {
        text: message.innerText.replace(/\s+/g, ' ').trim(),
        kind,
        buttons: [...el.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.innerText || '').trim()),
      };
    })).catch(() => []);
}

/** Whether a notification still holds a change that can be undone (its "Undo" button). */
function waitingChange(list) {
  return list.some((n) => n.buttons.some((b) => /^undo$/i.test(b)));
}

/** The open dialog of the page (a confirmation), or none. */
async function dialog(world) {
  return world.page.evaluate(() => {
    const el = [...document.querySelectorAll('[role=dialog]')].find((d) => d.offsetWidth || d.offsetHeight);
    if (!el) return null;
    const title = el.querySelector('h2, [id$="dialog-title"]');
    return {
      title: title ? title.innerText.trim() : '',
      text: el.innerText.replace(/\s+/g, ' ').trim(),
      buttons: [...el.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean),
    };
  }).catch(() => null);
}

// ---------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------

const LIST = '#main-content';

/** The rows of the list of the page: the text of each cell, and whether the row is selected. */
async function listRows(world) {
  return world.page.evaluate((root) => {
    const main = document.querySelector(root) || document.body;
    const table = [...main.querySelectorAll('table')].find((t) => t.querySelector('tbody tr td'));
    if (!table) return { table: false, headers: [], rows: [] };
    const headers = [...table.querySelectorAll('thead th')].map((th) => th.innerText.replace(/\s+/g, ' ').trim());
    const rows = [...table.querySelectorAll('tbody tr')].filter((tr) => tr.querySelectorAll('td').length > 1).map((tr) => ({
      cells: [...tr.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim()),
      selected: !!tr.querySelector('input[type=checkbox]:checked'),
    }));
    return { table: true, headers, rows };
  }, LIST).catch(() => ({ table: false, headers: [], rows: [] }));
}

/** The row of the list whose cells hold the text (one cell equal to it, or else containing it). */
function findRow(rows, text) {
  const exact = rows.findIndex((r) => r.cells.some((c) => same(c, text)));
  if (exact >= 0) return exact;
  return rows.findIndex((r) => r.cells.some((c) => c.toLowerCase().includes(clean(text).toLowerCase())));
}

/** A locator for the n-th data row of the list of the page. */
function rowLocator(world, index) {
  return world.page.locator(`${LIST} table tbody tr:has(td + td)`).nth(index);
}

/** The text of the pagination ("1-10 of 13"), or "". */
async function paginationText(world) {
  return world.page.evaluate(() => {
    const el = document.querySelector('#main-content .MuiTablePagination-displayedRows');
    return el ? el.innerText.trim() : '';
  }).catch(() => '');
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

/**
 * The input of a form or a filter by its label: the wrapper of the input
 * (`.ra-input`, a filter field, or the form control) whose label reads the
 * text, a "*" of a required field aside.
 */
async function inputByLabel(world, label) {
  const page = world.page;
  const wanted = clean(label).toLowerCase();
  const index = await page.evaluate((wantedText) => {
    const visible = (el) => !!(el.offsetWidth || el.offsetHeight);
    const wrappers = [...document.querySelectorAll('#main-content .MuiFormControl-root, #main-content .ra-input, #main-content .filter-field, [role=dialog] .MuiFormControl-root')];
    const read = (w) => {
      const l = w.querySelector('label, legend, .MuiFormLabel-root, .RaLabeled-label');
      return l ? l.innerText.replace(/\*/g, '').replace(/\s+/g, ' ').trim().toLowerCase() : '';
    };
    const found = wrappers.filter(visible).find((w) => read(w) === wantedText && w.querySelector('input, textarea, [role=combobox], [role=button]'));
    if (!found) return -1;
    document.querySelectorAll('[data-webship-input]').forEach((e) => e.removeAttribute('data-webship-input'));
    found.setAttribute('data-webship-input', '1');
    return 1;
  }, wanted).catch(() => -1);
  if (index < 0) return null;
  return page.locator('[data-webship-input="1"]').first();
}

/** The labels of the inputs the page shows, for a failure message. */
async function inputLabels(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('#main-content .MuiFormControl-root, #main-content .ra-input, #main-content .filter-field, [role=dialog] .MuiFormControl-root')]
    .filter((w) => w.offsetWidth || w.offsetHeight)
    .map((w) => { const l = w.querySelector('label, legend, .MuiFormLabel-root'); return l ? l.innerText.replace(/\*/g, '').trim() : ''; })
    .filter(Boolean)).catch(() => []);
}

/** The error text an input shows under it (its helper text in the error state), or "". */
async function inputError(wrapper) {
  return wrapper.evaluate((w) => {
    const helper = w.querySelector('.MuiFormHelperText-root.Mui-error, .Mui-error.MuiFormHelperText-root');
    const invalid = w.querySelector('[aria-invalid=true]');
    if (helper) return helper.innerText.replace(/\s+/g, ' ').trim() || (invalid ? 'invalid' : '');
    return invalid ? 'invalid' : '';
  }).catch(() => '');
}

/**
 * Choose an option of a select or an autocomplete input: open it (an
 * autocomplete gets the text typed, so it can ask its server), then click the
 * option whose text is the value.
 */
async function chooseOption(world, wrapper, label, value) {
  const page = world.page;
  const autocomplete = wrapper.locator('input[role=combobox]').first();
  if (await autocomplete.count()) {
    await autocomplete.click();
    await autocomplete.fill(value);
  } else {
    const select = wrapper.locator('[role=combobox], [aria-haspopup=listbox]').first();
    if (!(await select.count())) {
      throw friendly({ message: `The field "${label}" offers no choices: it is not a select or an autocomplete input.`, hint: `Fill it in instead: I fill in "${label}" with "${value}".` });
    }
    await select.click();
  }
  const option = page.locator('[role=listbox] [role=option]').filter({ hasText: new RegExp(`^\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).first();
  try {
    await option.waitFor({ state: 'visible', timeout: budget(world) });
  } catch {
    const offered = await page.locator('[role=listbox] [role=option]').allInnerTexts().catch(() => []);
    await page.keyboard.press('Escape').catch(() => {});
    throw friendly({
      message: `The field "${label}" offers no "${value}". It offers ${listed(offered)}.`,
      hint: 'The choices are the ones the admin lists (an autocomplete asks its server with the text typed): check the spelling, or that the record exists.',
    });
  }
  await option.click();
  await eventually(world, () => page.locator('[role=listbox]:visible').count(), (n) => n === 0, () => ({
    message: `The choices of "${label}" stayed open after "${value}" was chosen.`, hint: 'Press Escape, or click elsewhere on the page.',
  })).catch(async () => { await page.keyboard.press('Escape').catch(() => {}); });
}

module.exports = {
  budget,
  clean,
  listed,
  same,
  siteRoot,
  siteUrl,
  onSite,
  eventually,
  NOT_THE_ADMIN,
  pageState,
  settled,
  onAdmin,
  resolveUser,
  SESSIONS,
  sessionKey,
  forgetSession,
  loginForm,
  submitLogin,
  logInAs,
  logOut,
  notifications,
  waitingChange,
  dialog,
  LIST,
  listRows,
  findRow,
  rowLocator,
  paginationText,
  inputByLabel,
  inputLabels,
  inputError,
  chooseOption,
};
