'use strict';

// The list of a resource: its rows, the search and the filters, the sort, the
// pagination, the selection of rows and the bulk actions. Every step waits for
// the data of the list (the loading indicator of the app bar), not the clock.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  clean,
  listed,
  same,
  eventually,
  settled,
  onAdmin,
  listRows,
  findRow,
  rowLocator,
  paginationText,
  inputByLabel,
  inputLabels,
  chooseOption,
} = require('./admin-helpers');

const NO_LIST = 'Open the list first (When I open "Posts" in the menu).';

async function rowsOrFail(world) {
  await onAdmin(world);
  const list = await listRows(world);
  if (!list.table) {
    const text = await world.page.locator('#main-content').innerText().catch(() => '');
    throw friendly({ message: `The page shows no list with rows: "${clean(text).slice(0, 160)}".`, hint: `${NO_LIST} An empty list shows its own message instead of rows.` });
  }
  return list;
}

/** The index of the row with the text, or a friendly failure. */
async function rowIndex(world, text) {
  const list = await rowsOrFail(world);
  const index = findRow(list.rows, text);
  if (index < 0) {
    throw friendly({
      message: `The list has no row with "${text}". Its rows: ${listed(list.rows.map((r) => r.cells.filter(Boolean).slice(0, 2).join(' | ')))}.`,
      hint: 'The list shows one page at a time: search for the row, or go to the page that holds it.',
    });
  }
  return index;
}

/**
 * How many rows the list of the page shows (one page of it).
 *
 * Example #1: Then the list should show 10 rows
 * Example #2: Then the list should show 1 row
 * Example #3: And the list should show 4 rows
 * Example #4: Then the list should show 0 rows
 * Example #5: And the list should show 3 rows
 */
Then(/^the list should show (\d+) rows?$/, async function (count) {
  const wanted = Number(count);
  await onAdmin(this);
  const list = await eventually(this, () => listRows(this), (l) => l.rows.length === wanted, (l) => ({
    message: `Expected the list to show ${wanted} row(s), but it shows ${l.rows.length}${l.table ? '' : ' (no list on the page)'}.`,
    hint: 'The list shows one page at a time (the pagination says how many records there are in all); a search or a filter narrows it.',
  }), 5000);
  return list;
});

/**
 * Whether the list shows a row with a text in one of its cells.
 *
 * Example #1: Then the list should show a row with "Walking the old town"
 * Example #2: Then the list should not show a row with "Webship test post"
 * Example #3: And the list should show a row with "Ada Brook"
 * Example #4: And the list should not show a row with "Webship test comment"
 * Example #5: Then the list should show a row with "draft"
 */
Then(/^the list should( not)* show a row with "([^"]*)"$/, async function (notCase, text) {
  await onAdmin(this);
  const wanted = !notCase;
  await eventually(this, () => listRows(this), (l) => (findRow(l.rows, text) >= 0) === wanted, (l) => ({
    message: wanted
      ? `Expected the list to show a row with "${text}". Its rows: ${listed(l.rows.map((r) => r.cells.filter(Boolean).slice(0, 2).join(' | ')))}.`
      : `Expected the list not to show a row with "${text}", but it does.`,
    hint: wanted ? 'The list shows one page at a time: search for the row, or go to the page that holds it.' : 'A change that can still be undone shows at once: wait for it to reach the server first.',
  }), 5000);
});

/**
 * What a cell of a row shows, by the row's text and the column's header.
 *
 * Example #1: Then the row "Walking the old town" should show "published" in the "Status" column
 * Example #2: And the row "Webship test post" should show "draft" in the "Status" column
 * Example #3: Then the row "Ada Brook" should show "ada.brook@example.org" in the "Email" column
 * Example #4: And the row "Mia" should show "Getting started with the garden" in the "Post" column
 * Example #5: Then the row "Webship test post" should show "Ben Carter" in the "Author" column
 */
Then(/^the row "([^"]*)" should show "([^"]*)" in the "([^"]*)" column$/, async function (rowText, value, column) {
  await onAdmin(this);
  await eventually(this, () => listRows(this), (l) => {
    const col = l.headers.findIndex((h) => same(h, column));
    const row = findRow(l.rows, rowText);
    return col >= 0 && row >= 0 && same(l.rows[row].cells[col], value);
  }, (l) => {
    const col = l.headers.findIndex((h) => same(h, column));
    const row = findRow(l.rows, rowText);
    if (col < 0) return { message: `The list has no "${column}" column. Its columns: ${listed(l.headers)}.`, hint: 'Name the column by its header.' };
    if (row < 0) return { message: `The list has no row with "${rowText}".`, hint: 'The list shows one page at a time.' };
    return { message: `Expected the row "${rowText}" to show "${value}" in the "${column}" column, but it shows "${l.rows[row].cells[col]}".`, hint: 'A change that can still be undone shows at once; a refused one goes back when the server answers.' };
  }, 5000);
});

/**
 * Open a row of the list as a click on it does (its edit or its show page,
 * as the list is made). Waits for the page and its data.
 *
 * Example #1: When I open the row "Walking the old town"
 * Example #2: When we open the row "Webship test post"
 * Example #3: And I open the row "Mia"
 * Example #4: And I open the row "Ada Brook"
 * Example #5: When I open the row "Webship test comment"
 */
When(/^(I |we )*open the row "([^"]*)"$/, async function (pronounCase, text) {
  const index = await rowIndex(this, text);
  const row = rowLocator(this, index);
  const cell = row.locator('td').filter({ hasText: new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first();
  const before = this.page.url();
  await cell.click();
  await eventually(this, async () => this.page.url(), (u) => u !== before, () => ({
    message: `A click on the row "${text}" opened nothing.`, hint: 'The list opens a record on a click only when it is made to; use the row\'s own button instead (When I click "Edit" in the row "…").',
  }), 5000);
  await settled(this);
});

/**
 * Press a button or a link of a row ("Edit", "Show"), by its label.
 *
 * Example #1: When I click "Edit" in the row "Walking the old town"
 * Example #2: When I click "Show" in the row "Webship test post"
 * Example #3: And we click "Edit" in the row "Webship test post"
 * Example #4: And I click "Show" in the row "Getting started with the garden"
 * Example #5: When we click "Edit" in the row "Walking the old town"
 */
When(/^(I |we )*click "([^"]*)" in the row "([^"]*)"$/, async function (pronounCase, label, text) {
  const index = await rowIndex(this, text);
  const row = rowLocator(this, index);
  const target = row.locator('a, button').filter({ hasText: new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') })
    .or(row.locator(`a[aria-label="${label}"], button[aria-label="${label}"]`)).first();
  if (!(await target.count())) {
    const offered = await row.locator('a, button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.innerText));
    throw friendly({ message: `The row "${text}" has no "${label}". It has ${listed(offered)}.`, hint: 'A row shows only the buttons the account may use.' });
  }
  await target.click();
  await settled(this);
});

/** The search box of the list. */
function searchBox(world) {
  return world.page.locator('#main-content .filter-field[data-source="q"] input, #main-content input[name="q"]').first();
}

/**
 * Search the list: type into its search box and wait for the list of the
 * text (the admin asks its server after a short pause in the typing).
 *
 * Example #1: When I search the list for "garden"
 * Example #2: When we search the list for "Webship test"
 * Example #3: And I search the list for "old town"
 * Example #4: When I search the list for ""
 * Example #5: And we search the list for "maps"
 */
When(/^(I |we )*search the list for "([^"]*)"$/, async function (pronounCase, text) {
  await rowsOrFail(this).catch(() => onAdmin(this));
  const box = searchBox(this);
  if (!(await box.count())) {
    throw friendly({ message: 'The list has no search box.', hint: 'A list gets one from its filters (a search input that is always on).' });
  }
  await box.fill(text || '');
  await waitForListUrl(this, (filter) => clean(filter.q || '') === clean(text || ''));
});

/** The filter of the list, read from the address (the admin keeps it there). */
function listParams(url) {
  const hash = String(url).split('#')[1] || '';
  const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : (String(url).split('?')[1] || '');
  const params = new URLSearchParams(query);
  let filter = {};
  try { filter = JSON.parse(params.get('filter') || '{}'); } catch { filter = {}; }
  return { filter, sort: params.get('sort'), order: params.get('order'), page: Number(params.get('page') || 1) };
}

/** Wait until the address of the list says what a change asked for, then for its data. */
async function waitForListUrl(world, check) {
  await eventually(world, async () => listParams(world.page.url()), (p) => check(p.filter, p), (p) => ({
    message: `The list did not take the change: its filter is ${JSON.stringify(p.filter)}.`,
    hint: 'The admin keeps the filter of a list in the address: check that the list reads its filters from there (the default).',
  }));
  await settled(world);
}

/**
 * Show a filter of the list: "Add filter", then the filter by its label.
 *
 * Example #1: When I add the filter "Status"
 * Example #2: When we add the filter "Author"
 * Example #3: And I add the filter "Status"
 * Example #4: And we add the filter "Status"
 * Example #5: When I add the filter "Author"
 */
When(/^(I |we )*add the filter "([^"]*)"$/, async function (pronounCase, label) {
  await onAdmin(this);
  const button = this.page.locator('#main-content button[aria-label="Add filter"], #main-content .add-filter').first();
  if (!(await button.count())) {
    throw friendly({ message: 'The list has no "Add filter" button.', hint: 'A list offers it when it has filters that are not always shown.' });
  }
  await button.click();
  const items = this.page.locator('.new-filter-item:visible');
  await items.first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  const names = (await items.allTextContents()).map(clean);
  const index = names.findIndex((n) => same(n, label));
  if (index < 0) {
    await this.page.keyboard.press('Escape');
    throw friendly({ message: `"Add filter" offers no "${label}". It offers ${listed(names)}.`, hint: 'A filter that is shown already is not offered again.' });
  }
  await items.nth(index).click();
  await eventually(this, () => inputByLabel(this, label), (w) => !!w, () => ({ message: `The filter "${label}" did not show.`, hint: 'Check the label of the filter.' }), 5000);
});

/**
 * Set a filter of the list that shows (a choice of a select or an
 * autocomplete, or a text typed into a text filter), and wait for the list.
 *
 * Example #1: When I set the filter "Status" to "Draft"
 * Example #2: When we set the filter "Author" to "Ben Carter"
 * Example #3: And I set the filter "Status" to "Published"
 * Example #4: And we set the filter "Status" to "Draft"
 * Example #5: When I set the filter "Author" to "Ada Brook"
 */
When(/^(I |we )*set the filter "([^"]*)" to "([^"]*)"$/, async function (pronounCase, label, value) {
  await onAdmin(this);
  const wrapper = await inputByLabel(this, label);
  if (!wrapper) {
    throw friendly({ message: `The list shows no filter "${label}". It shows ${listed(await inputLabels(this))}.`, hint: `Show it first: When I add the filter "${label}".` });
  }
  const source = await wrapper.getAttribute('data-source').catch(() => null)
    || await wrapper.locator('[data-source]').first().getAttribute('data-source').catch(() => null);
  const before = JSON.stringify(listParams(this.page.url()).filter);
  if (await wrapper.locator('[role=combobox], [aria-haspopup=listbox]').count()) {
    await chooseOption(this, wrapper, label, value);
  } else {
    await wrapper.locator('input, textarea').first().fill(value);
  }
  await waitForListUrl(this, (filter) => (source ? filter[source] !== undefined : JSON.stringify(filter) !== before));
});

/**
 * Remove a filter of the list (its "Remove this filter" button), and wait
 * for the list.
 *
 * Example #1: When I remove the filter "Status"
 * Example #2: When we remove the filter "Author"
 * Example #3: And I remove the filter "Status"
 * Example #4: And we remove the filter "Status"
 * Example #5: When I remove the filter "Author"
 */
When(/^(I |we )*remove the filter "([^"]*)"$/, async function (pronounCase, label) {
  await onAdmin(this);
  const wrapper = await inputByLabel(this, label);
  if (!wrapper) {
    throw friendly({ message: `The list shows no filter "${label}". It shows ${listed(await inputLabels(this))}.`, hint: 'Only a filter that shows can be removed.' });
  }
  const field = this.page.locator('#main-content .filter-field', { has: wrapper }).or(wrapper.locator('xpath=ancestor-or-self::*[contains(@class,"filter-field")]')).first();
  const remove = field.locator('button[title="Remove this filter"], .hide-filter, button[data-key]').first();
  if (!(await remove.count())) {
    throw friendly({ message: `The filter "${label}" cannot be removed.`, hint: 'A filter that is always on has no remove button.' });
  }
  const source = await field.getAttribute('data-source');
  await remove.click();
  await waitForListUrl(this, (filter) => !source || filter[source] === undefined);
});

/** The sort of the list, read from its headers: the column and the direction. */
async function sortState(world) {
  return world.page.evaluate(() => {
    const active = document.querySelector('#main-content thead .MuiTableSortLabel-root.Mui-active');
    if (!active) return null;
    const th = active.closest('th');
    const direction = /directionAsc/.test(active.className) ? 'ascending' : 'descending';
    return { column: (th ? th.innerText : active.innerText).replace(/\s+/g, ' ').trim(), direction };
  }).catch(() => null);
}

/**
 * Sort the list by a column: a click on its header (a second click on the
 * same header turns the order around). Waits for the list.
 *
 * Example #1: When I sort the list by "Title"
 * Example #2: When we sort the list by "Views"
 * Example #3: And I sort the list by "Title"
 * Example #4: And we sort the list by "Published on"
 * Example #5: When I sort the list by "Author"
 */
When(/^(I |we )*sort the list by "([^"]*)"$/, async function (pronounCase, column) {
  const list = await rowsOrFail(this);
  const header = this.page.locator('#main-content thead th .MuiTableSortLabel-root, #main-content thead th [data-field]')
    .filter({ hasText: new RegExp(`^\\s*${column.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).first();
  if (!(await header.count())) {
    throw friendly({ message: `The list cannot be sorted by "${column}". Its columns: ${listed(list.headers)}.`, hint: 'Only a column with a sort button in its header sorts the list.' });
  }
  const before = listParams(this.page.url());
  await header.click();
  await waitForListUrl(this, (f, p) => p.sort !== before.sort || p.order !== before.order);
});

/**
 * The sort of the list: the column whose header is active, and the direction.
 *
 * Example #1: Then the list should be sorted by "Title" in ascending order
 * Example #2: Then the list should be sorted by "Published on" in descending order
 * Example #3: And the list should be sorted by "Views" in descending order
 * Example #4: And the list should be sorted by "Title" in descending order
 * Example #5: Then the list should be sorted by "Author" in ascending order
 */
Then(/^the list should be sorted by "([^"]*)" in (ascending|descending) order$/, async function (column, direction) {
  await onAdmin(this);
  await eventually(this, () => sortState(this), (s) => s && same(s.column, column) && s.direction === direction, (s) => ({
    message: s ? `Expected the list sorted by "${column}" in ${direction} order, but it is sorted by "${s.column}" in ${s.direction} order.` : `Expected the list sorted by "${column}", but no column header shows a sort.`,
    hint: 'A click on a column header sorts by it; a second click turns the order around.',
  }), 5000);
  // The rows follow the header.
  const list = await listRows(this);
  const col = list.headers.findIndex((h) => same(h, column));
  if (col >= 0) {
    const values = list.rows.map((r) => r.cells[col]);
    const numeric = values.every((v) => v !== '' && !Number.isNaN(Number(v.replace(/[, ]/g, ''))));
    const dates = !numeric && values.every((v) => !Number.isNaN(Date.parse(v)));
    const key = (v) => (numeric ? Number(v.replace(/[, ]/g, '')) : dates ? Date.parse(v) : v.toLowerCase());
    for (let i = 1; i < values.length; i += 1) {
      const a = key(values[i - 1]);
      const b = key(values[i]);
      const ordered = typeof a === 'number' ? (direction === 'ascending' ? a <= b : a >= b)
        : (direction === 'ascending' ? String(a).localeCompare(String(b), 'en', { numeric: true }) <= 0 : String(a).localeCompare(String(b), 'en', { numeric: true }) >= 0);
      if (!ordered) {
        throw friendly({ message: `The header says "${column}" ${direction}, but the rows are not: "${values[i - 1]}" comes before "${values[i]}".`, hint: 'The server sorts the records: check its sort of this field.' });
      }
    }
  }
});

/**
 * What the pagination of the list says: the records shown and how many in
 * all ("1-10 of 13").
 *
 * Example #1: Then the pagination should read "1-10 of 13"
 * Example #2: Then the pagination should read "11-13 of 13"
 * Example #3: And the pagination should read "1-4 of 4"
 * Example #4: And the pagination should read "1-1 of 1"
 * Example #5: Then the pagination should read "1-6 of 6"
 */
Then(/^the pagination should read "([^"]*)"$/, async function (text) {
  await onAdmin(this);
  const norm = (t) => clean(t).replace(/[–—]/g, '-').replace(/\s*-\s*/g, '-');
  await eventually(this, () => paginationText(this), (t) => norm(t) === norm(text), (t) => ({
    message: t ? `Expected the pagination to read "${text}", but it reads "${t}".` : `Expected the pagination to read "${text}", but the list shows no pagination.`,
    hint: 'A search or a filter changes how many records there are; the list shows one page at a time.',
  }), 5000);
});

/**
 * Go to a page of the list with its pagination ("Go to page 2", or the next
 * or the previous page). Waits for the list.
 *
 * Example #1: When I go to page 2 of the list
 * Example #2: When we go to page 1 of the list
 * Example #3: When I go to the next page of the list
 * Example #4: When I go to the previous page of the list
 * Example #5: And we go to the next page of the list
 */
When(/^(I |we )*go to (?:page (\d+)|the (next|previous) page) of the list$/, async function (pronounCase, number, way) {
  await rowsOrFail(this);
  const label = number ? `Go to page ${number}` : `Go to ${way} page`;
  const current = Number(number) && (await this.page.locator('#main-content nav button[aria-current=page]').innerText().catch(() => '')) === String(number);
  if (current) return;
  const button = this.page.locator(`#main-content button[aria-label="${label}"]`).first();
  if (!(await button.count()) || (await button.isDisabled())) {
    throw friendly({ message: `The list has no "${label}" (${await paginationText(this) || 'no pagination'}).`, hint: 'The pagination offers only the pages the list has.' });
  }
  const before = listParams(this.page.url()).page;
  await button.click();
  await waitForListUrl(this, (f, p) => p.page !== before);
});

/**
 * Select rows of the list with their checkboxes, by their text (one row, or
 * several in a comma-separated list of quoted texts).
 *
 * Example #1: When I select the row "Walking the old town"
 * Example #2: When I select the rows "Webship test one", "Webship test two"
 * Example #3: And we select the row "Webship test post"
 * Example #4: And I select the rows "Mia", "Noah"
 * Example #5: When we select the row "Webship test comment"
 */
When(/^(I |we )*select the rows? ((?:"[^"]*"(?:,\s*|\s+and\s+)?)+)$/, async function (pronounCase, texts) {
  const wanted = [...texts.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  for (const text of wanted) {
    const index = await rowIndex(this, text);
    const box = rowLocator(this, index).locator('input[type=checkbox]').first();
    if (!(await box.count())) throw friendly({ message: `The row "${text}" has no checkbox.`, hint: 'A list offers row selection when it has bulk actions for the account.' });
    if (!(await box.isChecked())) await box.check();
  }
});

/**
 * Select every row of the page of the list (the checkbox of its header).
 *
 * Example #1: When I select all the rows of the page
 * Example #2: When we select all the rows of the page
 * Example #3: And I select all the rows of the page
 * Example #4: And we select all the rows of the page
 * Example #5: Then I select all the rows of the page
 */
When(/^(I |we )*select all the rows of the page$/, async function (pronounCase) {
  await rowsOrFail(this);
  const box = this.page.locator('#main-content thead input[type=checkbox]').first();
  if (!(await box.count())) throw friendly({ message: 'The list has no checkbox to select every row.', hint: 'A list offers row selection when it has bulk actions for the account.' });
  if (!(await box.isChecked())) await box.check();
});

/** What the bulk actions bar says: how many rows are selected, and its buttons. */
async function bulkBar(world) {
  return world.page.evaluate(() => {
    const bar = document.querySelector('#main-content [data-test=bulk-actions-toolbar]');
    const visible = bar && (bar.offsetWidth || bar.offsetHeight) && !/RaBulkActionsToolbar-collapsed/.test(bar.className);
    if (!visible) return { shown: false, selected: 0, buttons: [] };
    const text = bar.innerText;
    const n = (text.match(/(\d+)/) || [])[1];
    return { shown: true, selected: n ? Number(n) : 0, text: text.split('\n')[0], buttons: [...bar.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.innerText.trim()).filter((b) => b && b !== 'Unselect') };
  }).catch(() => ({ shown: false, selected: 0, buttons: [] }));
}

/**
 * How many rows are selected, as the bulk actions bar of the list says it.
 *
 * Example #1: Then 2 rows should be selected
 * Example #2: Then 1 row should be selected
 * Example #3: And 0 rows should be selected
 * Example #4: And 10 rows should be selected
 * Example #5: Then 3 rows should be selected
 */
Then(/^(\d+) rows? should be selected$/, async function (count) {
  const wanted = Number(count);
  await onAdmin(this);
  await eventually(this, () => bulkBar(this), (b) => (wanted === 0 ? !b.shown : b.shown && b.selected === wanted), (b) => ({
    message: `Expected ${wanted} selected row(s), but ${b.shown ? `the bulk actions bar says "${b.text}"` : 'no row is selected'}.`,
    hint: 'The selection of a list stays while the list changes page; a bulk action clears it.',
  }), 5000);
});

/**
 * Run a bulk action on the selected rows: a button of the bulk actions bar
 * ("Delete", "Export", or one of the app's own). An action that asks first
 * opens its confirmation; one that can be undone shows its notification.
 *
 * Example #1: When I apply the bulk action "Delete"
 * Example #2: When we apply the bulk action "Publish"
 * Example #3: And I apply the bulk action "Publish"
 * Example #4: And we apply the bulk action "Delete"
 * Example #5: When I apply the bulk action "Export"
 */
When(/^(I |we )*apply the bulk action "([^"]*)"$/, async function (pronounCase, label) {
  await onAdmin(this);
  const bar = await bulkBar(this);
  if (!bar.shown) throw friendly({ message: `No row is selected, so there is no bulk action "${label}".`, hint: 'Select rows first (When I select the row "…").' });
  const button = this.page.locator('#main-content [data-test=bulk-actions-toolbar] button')
    .filter({ hasText: new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).first();
  if (!(await button.count())) throw friendly({ message: `The bulk actions bar has no "${label}". It has ${listed(bar.buttons)}.`, hint: 'The bar shows only the actions the account may use.' });
  await button.click();
  await this.page.waitForFunction(() => !document.querySelector('.app-loader') || document.querySelector('[role=dialog]') || document.querySelector('[role=alert]'), null, { timeout: 10000 }).catch(() => {});
});
