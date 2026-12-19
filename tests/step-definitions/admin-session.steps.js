'use strict';

// The session and the frame of the admin: logging in by a handle of the users
// registry or with a user name and a password, logging out, who is signed in,
// the menu, the title of the app bar, the access-denied and not-found pages,
// the theme and the language, and the wait for the data of the page.
//
// Accounts are configuration, not test data: they are listed in cucumber.js
// (`worldParameters.users`) and created once by the build of the app. A
// feature never creates or deletes users.

const { Given, When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  clean,
  listed,
  same,
  eventually,
  pageState,
  settled,
  onAdmin,
  resolveUser,
  logInAs,
  logOut,
  submitLogin,
  notifications,
} = require('./admin-helpers');

/**
 * Log in as an account of the users registry (`worldParameters.users` in
 * cucumber.js), by its handle. An account that logged in earlier in the run
 * gets its session back; otherwise, or when the server no longer takes that
 * session, the step sends the user name and the password through the login
 * form. The admin's own preferences (list filters, theme, language) start
 * from their defaults.
 *
 * Example #1: Given I am a logged in user with the "administrator" user
 * Example #2: Given we are a logged in user with the "editor" user
 * Example #3: Given I am a logged in user with "viewer"
 * Example #4: And I am a logged in user with the "viewer" user
 * Example #5: Given we are a logged in user with the "administrator" user
 */
Given(/^(I am |we are )*a logged in user with( the)* "([^"]*)"( user)*$/, { timeout: 120000 }, async function (pronounCase, theCase, handle, userCase) {
  await logInAs(this, handle);
});

/**
 * Log in through the login page as a person does: the user name and the
 * password of the account of the users registry, then the form's button. A
 * new session, never one kept from earlier. Fails when the admin refuses it.
 *
 * Example #1: When I log in as "viewer" with the login form
 * Example #2: When we log in as "administrator" with the login form
 * Example #3: When I log in as "editor" with the login form
 * Example #4: And I log in as "editor" with the login form
 * Example #5: When we log in as "viewer" with the login form
 */
When(/^(I |we )*log in as "([^"]*)" with the login form$/, { timeout: 120000 }, async function (pronounCase, handle) {
  const user = resolveUser(this, handle);
  const state = await submitLogin(this, user.username, user.password);
  if (!state.layout || state.login) {
    const said = await notifications(this);
    throw friendly({
      message: `The login form refused "${handle}" (${user.username})${said.length ? `: ${listed(said.map((n) => n.text))}` : ''}.`,
      hint: 'Check the user name and the password of the account in worldParameters.users, and that the build of the app created the account.',
    });
  }
});

/**
 * Send the login form with a user name and a password. The step does not
 * expect the login to succeed: assert the outcome with the next step (a
 * notification, who is logged in).
 *
 * Example #1: When I log in with the username "viewer" and the password "wrong-password"
 * Example #2: When we log in with the username "nobody" and the password "Whatever-123!"
 * Example #3: When I log in with the username "editor" and the password "wrong-password"
 * Example #4: And I log in with the username "administrator" and the password "not-the-password"
 * Example #5: When we log in with the username "" and the password "wrong-password"
 */
When(/^(I |we )*log in with the username "([^"]*)" and the password "([^"]*)"$/, { timeout: 120000 }, async function (pronounCase, username, password) {
  await submitLogin(this, username || '', password || '');
});

/**
 * Log out: "Logout" in the account menu of the app bar. Waits for the login
 * page.
 *
 * Example #1: When I log out
 * Example #2: When we log out
 * Example #3: And I log out
 * Example #4: Then I log out
 * Example #5: And we log out
 */
When(/^(I |we )*log out$/, async function (pronounCase) {
  await logOut(this);
});

/**
 * Who is signed in: the account button of the app bar shows the name of the
 * account of the users registry (its `name`, else its user name).
 *
 * Example #1: Then I should be logged in as "editor"
 * Example #2: Then we should be logged in as "administrator"
 * Example #3: And I should be logged in as "viewer"
 * Example #4: Then I should be logged in as "administrator"
 * Example #5: And we should be logged in as "editor"
 */
Then(/^(I |we )*should be logged in as "([^"]*)"$/, async function (pronounCase, handle) {
  const user = resolveUser(this, handle);
  await onAdmin(this);
  const state = await eventually(this, () => pageState(this.page), (s) => s && s.layout && !s.login && same(s.account, user.name), (s) => ({
    message: s && s.layout && !s.login
      ? `Expected "${handle}" (${user.name}) to be logged in, but the account button shows "${clean(s.account)}".`
      : `Expected "${handle}" (${user.name}) to be logged in, but nobody is: the page shows the login form.`,
    hint: `The account button of the app bar shows the name of the account: set worldParameters.users.${handle}.name in cucumber.js to the name the admin shows.`,
  }));
  return state;
});

/**
 * Whether anybody is signed in: the app bar with its account button, or the
 * login page.
 *
 * Example #1: Then I should be logged in
 * Example #2: Then I should not be logged in
 * Example #3: And we should be logged in
 * Example #4: And we should not be logged in
 * Example #5: Then I should not be logged in
 */
Then(/^(I |we )*should( not)* be logged in$/, async function (pronounCase, notCase) {
  await onAdmin(this);
  const wanted = !notCase;
  await eventually(this, () => pageState(this.page), (s) => s && (wanted ? s.layout && !s.login : s.login), (s) => ({
    message: wanted
      ? 'Expected to be logged in, but the page shows the login form.'
      : `Expected nobody to be logged in, but the account button shows "${clean(s && s.account)}".`,
    hint: wanted ? 'Log in first (Given I am a logged in user with the "editor" user).' : 'Log out first (When I log out), or start as a visitor (Given I am an anonymous user).',
  }));
});

/**
 * Wait for the data of the page: the admin shows (its layout or its login
 * form), and its loading indicator is gone and stays gone. The steps of this
 * pack wait so on their own; this one is for the steps of webship-js that read
 * the page right after a change.
 *
 * Example #1: When I wait for the data to load
 * Example #2: And I wait for the data to load
 * Example #3: When we wait for the data to load
 * Example #4: Then I wait for the data to load
 * Example #5: And we wait for the data to load
 */
When(/^(I |we )*wait for the data to load$/, async function (pronounCase) {
  await settled(this);
});

/**
 * Press the "Refresh" button of the app bar: the admin asks its server for
 * the data of the page again. Waits for the answer.
 *
 * Example #1: When I refresh the data
 * Example #2: And I refresh the data
 * Example #3: When we refresh the data
 * Example #4: Then I refresh the data
 * Example #5: And we refresh the data
 */
When(/^(I |we )*refresh the data$/, async function (pronounCase) {
  await onAdmin(this);
  await this.page.locator('header .RaLoadingIndicator-loadedIcon, header button[aria-label="Refresh"]').first().click();
  await settled(this);
});

/**
 * Open an entry of the menu of the admin (the side bar), by its label. Waits
 * for its page and its data.
 *
 * Example #1: When I open "Posts" in the menu
 * Example #2: When we open "Comments" in the menu
 * Example #3: And I open "Dashboard" in the menu
 * Example #4: When I open "Authors" in the menu
 * Example #5: And we open "Posts" in the menu
 */
When(/^(I |we )*open "([^"]*)" in the menu$/, async function (pronounCase, label) {
  await onAdmin(this);
  const entries = await menuEntries(this);
  const index = entries.findIndex((e) => same(e, label));
  if (index < 0) {
    throw friendly({
      message: `The menu has no "${label}". It has ${listed(entries)}.`,
      hint: 'The menu lists only what the account may open: check the account, or the label of the entry.',
    });
  }
  await this.page.locator('.RaSidebar-fixed a[role=menuitem], .MuiDrawer-root a[role=menuitem], .RaMenu-root a[role=menuitem]').nth(index).click();
  await settled(this);
});

/** The labels of the entries of the menu of the admin. */
async function menuEntries(world) {
  return world.page.locator('.RaSidebar-fixed a[role=menuitem], .MuiDrawer-root a[role=menuitem], .RaMenu-root a[role=menuitem]')
    .evaluateAll((links) => links.map((a) => (a.innerText || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()))
    .catch(() => []);
}

/**
 * Whether the menu of the admin offers an entry: the menu lists only what the
 * account may open.
 *
 * Example #1: Then the menu should offer "Authors"
 * Example #2: Then the menu should not offer "Authors"
 * Example #3: And the menu should offer "Posts"
 * Example #4: And the menu should not offer "Settings"
 * Example #5: Then the menu should offer "Comments"
 */
Then(/^the menu should( not)* offer "([^"]*)"$/, async function (notCase, label) {
  await onAdmin(this);
  const entries = await eventually(this, () => menuEntries(this), (list) => list.some((e) => same(e, label)) === !notCase, () => null, 2000).catch(() => null);
  if (!entries) {
    const now = await menuEntries(this);
    throw friendly({
      message: notCase ? `Expected the menu not to offer "${label}", but it does. It has ${listed(now)}.` : `Expected the menu to offer "${label}". It has ${listed(now)}.`,
      hint: 'The menu lists what the account may open: check the account the scenario logged in as.',
    });
  }
});

/**
 * The title the app bar shows for the page ("Posts", "Post Getting started",
 * "Create Post").
 *
 * Example #1: Then the app bar should show the title "Posts"
 * Example #2: And the app bar should show the title "Create Post"
 * Example #3: Then the app bar should show the title "Comments"
 * Example #4: And the app bar should show the title "Post Walking the old town"
 * Example #5: Then the app bar should show the title "Dashboard"
 */
Then(/^the app bar should show the title "([^"]*)"$/, async function (title) {
  await onAdmin(this);
  await eventually(this, () => pageState(this.page), (s) => s && same(s.title, title), (s) => ({
    message: `Expected the app bar to show the title "${title}", but it shows "${clean(s && s.title)}".`,
    hint: 'The title is the name of the page: the resource for a list, "Create <name>" for a new record, the record itself for an edit or show page.',
  }));
});

/**
 * The page the admin shows to an account that may not open a page.
 *
 * Example #1: Then I should see the access-denied page
 * Example #2: Then I should not see the access-denied page
 * Example #3: And we should see the access-denied page
 * Example #4: And I should not see the access-denied page
 * Example #5: Then we should see the access-denied page
 */
Then(/^(I |we )*should( not)* see the access-denied page$/, async function (pronounCase, notCase) {
  await framePage(this, 'access-denied', !notCase);
});

/**
 * The page the admin shows for an address it has no page for.
 *
 * Example #1: Then I should see the not-found page
 * Example #2: Then I should not see the not-found page
 * Example #3: And we should see the not-found page
 * Example #4: And I should not see the not-found page
 * Example #5: Then we should see the not-found page
 */
Then(/^(I |we )*should( not)* see the not-found page$/, async function (pronounCase, notCase) {
  await framePage(this, 'not-found', !notCase);
});

const FRAME_PAGES = {
  'access-denied': { selector: '.RaAccessDenied-root, [class*="AccessDenied"]', text: /access denied|permissions to access/i },
  'not-found': { selector: '.RaNotFound-root, [class*="NotFound"]', text: /not found|wrong url/i },
};

async function framePage(world, kind, wanted) {
  await settled(world);
  const { selector, text } = FRAME_PAGES[kind];
  const read = () => world.page.evaluate(({ sel, source }) => {
    const main = document.querySelector('#main-content') || document.body;
    const byClass = !!main.querySelector(sel);
    const re = new RegExp(source, 'i');
    const heading = [...main.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => h.innerText).find((h) => re.test(h));
    return { shown: byClass || !!heading, text: main.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) };
  }, { sel: selector, source: text.source }).catch(() => ({ shown: false, text: '' }));
  await eventually(world, read, (v) => v.shown === wanted, (v) => ({
    message: wanted ? `Expected the ${kind} page, but the page shows: "${v.text}".` : `Expected not to see the ${kind} page, but the admin shows it: "${v.text}".`,
    hint: kind === 'access-denied' ? 'The admin shows it when the account may not open the page: check the account the scenario logged in as.' : 'The admin shows it for an address it has no page for: check the address.',
  }), 3000);
}

/**
 * Switch the theme with the button of the app bar ("Toggle light/dark mode").
 * The admin keeps the choice in its store.
 *
 * Example #1: When I switch to the dark theme
 * Example #2: When I switch to the light theme
 * Example #3: And we switch to the dark theme
 * Example #4: And I switch to the light theme
 * Example #5: When we switch to the dark theme
 */
When(/^(I |we )*switch to the (dark|light) theme$/, async function (pronounCase, mode) {
  await onAdmin(this);
  if ((await themeOf(this)) === mode) return;
  const toggle = await themeButton(this);
  if (!toggle) {
    throw friendly({ message: 'The app bar has no button to change the theme ("Toggle light/dark mode").', hint: 'The admin offers it when it has a dark theme as well as a light one.' });
  }
  await toggle.click();
  await eventually(this, () => themeOf(this), (m) => m === mode, (m) => ({
    message: `After the theme button the admin uses the ${m} theme, not the ${mode} one.`, hint: 'Check the themes the admin is given.',
  }));
});

/**
 * The theme button of the app bar ("Toggle light/dark mode" in English): the
 * button of the app bar that is not the menu button, the language menu, the
 * "Refresh" button or the account button (their labels change with the
 * language, their places do not).
 */
async function themeButton(world) {
  const buttons = world.page.locator('header .RaAppBar-toolbar button, header button');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const b = buttons.nth(i);
    const role = await b.evaluate((el) => ({
      label: el.getAttribute('aria-label') || '',
      popup: el.getAttribute('aria-haspopup') === 'true',
      cls: String(el.className),
    }));
    if (/toggle light\/dark mode/i.test(role.label)) return b;
    if (role.popup || /RaAppBar-menuButton|RaLoadingIndicator|RaUserMenu|skip-nav/.test(role.cls)) continue;
    if (await b.locator('svg').count()) return b;
  }
  return null;
}

/** The theme the page uses: dark when the background of the page is dark. */
async function themeOf(world) {
  return world.page.evaluate(() => {
    const parse = (c) => (c.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
    const layout = document.querySelector('.RaLayout-root, #main-content') || document.body;
    let el = layout;
    let rgb = [255, 255, 255];
    while (el) {
      const c = getComputedStyle(el).backgroundColor;
      if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) { rgb = parse(c); break; }
      el = el.parentElement;
    }
    const luminance = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    return luminance < 0.5 ? 'dark' : 'light';
  }).catch(() => 'light');
}

/**
 * The theme the admin uses, read from the colour of its page.
 *
 * Example #1: Then the admin should use the dark theme
 * Example #2: Then the admin should use the light theme
 * Example #3: And the admin should use the dark theme
 * Example #4: And the admin should use the light theme
 * Example #5: Then the admin should use the light theme
 */
Then(/^the admin should use the (dark|light) theme$/, async function (mode) {
  await onAdmin(this);
  await eventually(this, () => themeOf(this), (m) => m === mode, (m) => ({
    message: `Expected the ${mode} theme, but the admin uses the ${m} one.`, hint: 'The admin keeps the theme a person chose in its store, until the next logout.',
  }));
});

/** The language menu of the app bar: the button that shows the name of the current language. */
async function languageButton(world) {
  const buttons = world.page.locator('header button[aria-haspopup=true]');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const b = buttons.nth(i);
    const label = await b.getAttribute('aria-label');
    if (label === 'Profile' || /RaUserMenu/.test(String(await b.getAttribute('class')))) continue;
    const controls = await b.getAttribute('aria-controls');
    if (controls === 'simple-menu' || /language|langue/i.test(label || '')) return b;
  }
  return null;
}

/**
 * Choose a language in the language menu of the app bar, by its name as the
 * menu lists it ("Français"). Waits for the admin to show it.
 *
 * Example #1: When I choose the language "Français"
 * Example #2: When I choose the language "English"
 * Example #3: And we choose the language "Français"
 * Example #4: And I choose the language "English"
 * Example #5: When we choose the language "Français"
 */
When(/^(I |we )*choose the language "([^"]*)"$/, async function (pronounCase, language) {
  await onAdmin(this);
  const button = await languageButton(this);
  if (!button) {
    throw friendly({ message: 'The app bar has no language menu.', hint: 'The admin offers it when it is given more than one language.' });
  }
  if (same(await button.textContent(), language)) return;
  await button.click();
  const items = this.page.locator('[role=menu] [role=menuitem]:visible');
  const names = (await items.allTextContents()).map(clean);
  const index = names.findIndex((n) => same(n, language));
  if (index < 0) {
    await this.page.keyboard.press('Escape');
    throw friendly({ message: `The language menu has no "${language}". It lists ${listed(names)}.`, hint: 'Name the language as the menu lists it.' });
  }
  await items.nth(index).click();
  await eventually(this, async () => clean(await button.textContent()), (t) => same(t, language), (t) => ({
    message: `After choosing "${language}" the language menu shows "${t}".`, hint: 'Check the languages the admin is given.',
  }));
  await settled(this);
});

/**
 * The language the admin shows: the name its language menu shows.
 *
 * Example #1: Then the admin should be in "Français"
 * Example #2: Then the admin should be in "English"
 * Example #3: And the admin should be in "Français"
 * Example #4: And the admin should be in "English"
 * Example #5: Then the admin should be in "English"
 */
Then(/^the admin should be in "([^"]*)"$/, async function (language) {
  await onAdmin(this);
  const button = await languageButton(this);
  if (!button) throw friendly({ message: 'The app bar has no language menu.', hint: 'The admin offers it when it is given more than one language.' });
  await eventually(this, async () => clean(await button.textContent()), (t) => same(t, language), (t) => ({
    message: `Expected the admin in "${language}", but its language menu shows "${t}".`, hint: 'The admin keeps the language a person chose in its store, until the next logout.',
  }));
});


