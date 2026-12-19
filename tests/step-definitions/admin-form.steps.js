'use strict';

// Forms (create and edit pages) and the fields of a record's page: choosing in
// a select or an autocomplete input, the error of a field, the tabs of a form
// and their error mark, repeated fields (add and remove an item), saving, and
// what a field of a show page reads.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  clean,
  listed,
  same,
  eventually,
  settled,
  onAdmin,
  inputByLabel,
  inputLabels,
  inputError,
  chooseOption,
  notifications,
} = require('./admin-helpers');

async function fieldOrFail(world, label) {
  await onAdmin(world);
  const wrapper = await eventually(world, () => inputByLabel(world, label), (w) => !!w, () => null, 3000).catch(() => null);
  if (!wrapper) {
    throw friendly({
      message: `The page has no field "${label}". It shows ${listed(await inputLabels(world))}.`,
      hint: 'Name the field by its label. A field on another tab of the form shows once its tab is open (When I open the form tab "…").',
    });
  }
  return wrapper;
}

/**
 * Type a value into a text field of a form or a filter, by its label. The
 * label of a required field ends with "*", which a field's accessible name
 * keeps: this step reads the label as a person does, without it. An empty
 * value empties the field.
 *
 * Example #1: When I enter "Webship test post" in the "Title" field
 * Example #2: When I enter "A body." in the "Body" field
 * Example #3: And we enter "webship" in the "Tag" field
 * Example #4: And I enter "" in the "Teaser" field
 * Example #5: When we enter "Webship test comment" in the "Author" field
 */
When(/^(I |we )*enter "([^"]*)" in the "([^"]*)" field$/, async function (pronounCase, value, label) {
  const wrapper = await fieldOrFail(this, label);
  const input = wrapper.locator('input:not([type=hidden]):not([aria-hidden=true]), textarea:not([aria-hidden=true])').first();
  if (!(await input.count())) {
    throw friendly({ message: `The field "${label}" takes no typed text.`, hint: `Choose a value instead: When I choose "…" in the "${label}" field.` });
  }
  await input.fill(value || '');
});

/**
 * Choose an option of a select input, or of an autocomplete input (the text
 * is typed, so the input can ask its server, then the option is chosen), by
 * the field's label and the option's text.
 *
 * Example #1: When I choose "Draft" in the "Status" field
 * Example #2: When I choose "Ben Carter" in the "Author" field
 * Example #3: And we choose "Published" in the "Status" field
 * Example #4: And I choose "Getting started with the garden" in the "Post" field
 * Example #5: When we choose "Ada Brook" in the "Author" field
 */
When(/^(I |we )*choose "([^"]*)" in the "([^"]*)" field$/, async function (pronounCase, value, label) {
  const wrapper = await fieldOrFail(this, label);
  await chooseOption(this, wrapper, label, value);
});

/**
 * The error a field shows under it, after a save or once it was touched.
 *
 * Example #1: Then the "Title" field should show the error "Required"
 * Example #2: Then the "Title" field should show the error "A post with this title exists."
 * Example #3: And the "Author" field should show the error "Required"
 * Example #4: And the "Email" field should show the error "Must be a valid email"
 * Example #5: Then the "Body" field should show the error "Required"
 */
Then(/^the "([^"]*)" field should show the error "([^"]*)"$/, async function (label, error) {
  const wrapper = await fieldOrFail(this, label);
  await eventually(this, () => inputError(wrapper), (e) => same(e, error) || clean(e).toLowerCase().includes(clean(error).toLowerCase()), (e) => ({
    message: e ? `Expected the "${label}" field to show the error "${error}", but it shows "${e}".` : `Expected the "${label}" field to show the error "${error}", but it shows none.`,
    hint: 'A field shows its error after a save, or once it was left; an error of the server shows when the server refuses the record.',
  }), 5000);
});

/**
 * A field that shows no error.
 *
 * Example #1: Then the "Title" field should not show an error
 * Example #2: And the "Author" field should not show an error
 * Example #3: Then the "Body" field should not show an error
 * Example #4: And the "Email" field should not show an error
 * Example #5: Then the "Status" field should not show an error
 */
Then(/^the "([^"]*)" field should not show an error$/, async function (label) {
  const wrapper = await fieldOrFail(this, label);
  await eventually(this, () => inputError(wrapper), (e) => !e, (e) => ({
    message: `Expected the "${label}" field to show no error, but it shows "${e}".`, hint: 'Fill in the field so its rules hold.',
  }), 3000);
});

/** The tabs of the form of the page: their label, whether open, and whether marked with an error. */
async function formTabs(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('#main-content [role=tablist] [role=tab]')].map((t) => ({
    label: t.textContent.replace(/\s+/g, ' ').trim(),
    open: t.getAttribute('aria-selected') === 'true',
    error: /\berror\b|errorTabButton/.test(t.className) && /\berror\b/.test(t.className),
  }))).catch(() => []);
}

/**
 * Open a tab of the form (or of a record's page), by its label.
 *
 * Example #1: When I open the form tab "Body"
 * Example #2: When we open the form tab "Tags"
 * Example #3: And I open the form tab "Summary"
 * Example #4: And we open the form tab "Body"
 * Example #5: When I open the form tab "Tags"
 */
When(/^(I |we )*open the form tab "([^"]*)"$/, async function (pronounCase, label) {
  await onAdmin(this);
  const tabs = await formTabs(this);
  const index = tabs.findIndex((t) => same(t.label, label));
  if (index < 0) throw friendly({ message: `The form has no tab "${label}". Its tabs: ${listed(tabs.map((t) => t.label))}.`, hint: 'Name the tab by its label.' });
  await this.page.locator('#main-content [role=tablist] [role=tab]').nth(index).click();
  await eventually(this, () => formTabs(this), (list) => list[index] && list[index].open, () => ({ message: `The tab "${label}" did not open.`, hint: 'Check the tab.' }), 5000);
});

/**
 * Whether a tab of the form is marked with an error (a field on it breaks
 * its rules), so a person finds the field on another tab.
 *
 * Example #1: Then the form tab "Body" should show an error
 * Example #2: Then the form tab "Tags" should not show an error
 * Example #3: And the form tab "Summary" should show an error
 * Example #4: And the form tab "Body" should not show an error
 * Example #5: Then the form tab "Summary" should not show an error
 */
Then(/^the form tab "([^"]*)" should( not)* show an error$/, async function (label, notCase) {
  await onAdmin(this);
  const wanted = !notCase;
  await eventually(this, () => formTabs(this), (list) => {
    const tab = list.find((t) => same(t.label, label));
    return tab && tab.error === wanted;
  }, (list) => {
    const tab = list.find((t) => same(t.label, label));
    if (!tab) return { message: `The form has no tab "${label}". Its tabs: ${listed(list.map((t) => t.label))}.`, hint: 'Name the tab by its label.' };
    return { message: wanted ? `Expected the tab "${label}" to show an error, but it shows none.` : `Expected the tab "${label}" to show no error, but it does.`, hint: 'A tab is marked once the form was saved with a field of it that breaks its rules.' };
  }, 5000);
});

/** The items of a repeated field (an array input), by its label. */
async function arrayField(world, label) {
  await onAdmin(world);
  const wrapper = world.page.locator('#main-content .ra-input, #main-content .MuiFormControl-root')
    .filter({ has: world.page.locator('> .MuiFormLabel-root, > label, > span, > legend', { hasText: new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\*?\\s*$`, 'i') }) })
    .filter({ has: world.page.locator('ul') }).first();
  if (!(await wrapper.count())) {
    throw friendly({ message: `The form has no repeated field "${label}".`, hint: 'Name the field by its label; a field on another tab shows once its tab is open.' });
  }
  return wrapper;
}

/**
 * Add an item to a repeated field ("Add" under it).
 *
 * Example #1: When I add an item to "Tags"
 * Example #2: When we add an item to "Tags"
 * Example #3: And I add an item to "Tags"
 * Example #4: And we add an item to "Links"
 * Example #5: When I add an item to "Links"
 */
When(/^(I |we )*add an item to "([^"]*)"$/, async function (pronounCase, label) {
  const wrapper = await arrayField(this, label);
  const before = await wrapper.locator('ul > li').count();
  await wrapper.locator('button[aria-label="Add"], .button-add').last().click();
  await eventually(this, () => wrapper.locator('ul > li').count(), (n) => n === before + 1, (n) => ({ message: `"${label}" has ${n} item(s) after "Add", not ${before + 1}.`, hint: 'The field may hold a limited number of items.' }), 5000);
});

/**
 * Remove an item of a repeated field, by its position (1 is the first).
 *
 * Example #1: When I remove item 1 of "Tags"
 * Example #2: When we remove item 2 of "Tags"
 * Example #3: And I remove item 1 of "Tags"
 * Example #4: And we remove item 3 of "Links"
 * Example #5: When I remove item 2 of "Links"
 */
When(/^(I |we )*remove item (\d+) of "([^"]*)"$/, async function (pronounCase, position, label) {
  const wrapper = await arrayField(this, label);
  const items = wrapper.locator('ul > li');
  const before = await items.count();
  const n = Number(position);
  if (n < 1 || n > before) throw friendly({ message: `"${label}" has ${before} item(s), so there is no item ${n}.`, hint: 'Items count from 1.' });
  await items.nth(n - 1).locator('button[aria-label="Remove"], .button-remove').first().click();
  await eventually(this, () => items.count(), (c) => c === before - 1, (c) => ({ message: `"${label}" has ${c} item(s) after removing one of ${before}.`, hint: 'Check the item.' }), 5000);
});

/**
 * How many items a repeated field holds.
 *
 * Example #1: Then "Tags" should have 2 items
 * Example #2: Then "Tags" should have 0 items
 * Example #3: And "Tags" should have 1 item
 * Example #4: And "Links" should have 3 items
 * Example #5: Then "Links" should have 1 item
 */
Then(/^"([^"]*)" should have (\d+) items?$/, async function (label, count) {
  const wrapper = await arrayField(this, label);
  const wanted = Number(count);
  await eventually(this, () => wrapper.locator('ul > li').count(), (n) => n === wanted, (n) => ({
    message: `Expected "${label}" to have ${wanted} item(s), but it has ${n}.`, hint: 'Add or remove items with: When I add an item to "…", When I remove item 1 of "…".',
  }), 5000);
});

/** The save button of the form of the page. */
function saveButton(world) {
  return world.page.locator('#main-content form [role=toolbar] button[type=submit], #main-content form button[type=submit][aria-label="Save"]').first();
}

/**
 * Save the form (its "Save" button). The step waits for the admin's answer:
 * the next page, a notification, or the errors of the fields. A change that
 * can be undone has not reached the server yet: see "I wait for the change to
 * reach the server".
 *
 * Example #1: When I save the form
 * Example #2: When we save the form
 * Example #3: And I save the form
 * Example #4: And we save the form
 * Example #5: Then I save the form
 */
When(/^(I |we )*save the form$/, async function (pronounCase) {
  await onAdmin(this);
  const button = saveButton(this);
  if (!(await button.count())) throw friendly({ message: 'The page has no form with a "Save" button.', hint: 'Open a create or an edit page first.' });
  if (await button.isDisabled()) {
    throw friendly({ message: 'The "Save" button of the form is disabled: the form has no change to save.', hint: 'Change a field first; a form with no change keeps its button off.' });
  }
  const before = this.page.url();
  await button.click();
  await eventually(this, async () => ({ url: this.page.url(), n: await notifications(this) }), (v) => v.url !== before || v.n.length > 0, () => ({
    message: 'The form got no answer: no new page and no notification.', hint: 'Check that the server of the admin answers.',
  }));
  await settled(this);
});

/**
 * Whether the form can be saved: its "Save" button is on (the form has a
 * change) or off (nothing changed yet).
 *
 * Example #1: Then the form should be ready to save
 * Example #2: Then the form should not be ready to save
 * Example #3: And the form should be ready to save
 * Example #4: And the form should not be ready to save
 * Example #5: Then the form should not be ready to save
 */
Then(/^the form should( not)* be ready to save$/, async function (notCase) {
  await onAdmin(this);
  const button = saveButton(this);
  if (!(await button.count())) throw friendly({ message: 'The page has no form with a "Save" button.', hint: 'Open a create or an edit page first.' });
  const wanted = !notCase;
  await eventually(this, async () => !(await button.isDisabled()), (on) => on === wanted, () => ({
    message: wanted ? 'Expected the form to be ready to save, but its "Save" button is disabled.' : 'Expected the form not to be ready to save, but its "Save" button is on.',
    hint: 'A form turns its "Save" button on once a field changes.',
  }), 3000);
});

/** The fields of a record's page: label and value. */
async function shownFields(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('#main-content [class*="ra-field-"]')].map((el) => {
    const label = el.querySelector('.RaLabeled-label, p, label');
    const labelText = label ? label.innerText.replace(/\s+/g, ' ').trim() : '';
    const value = el.innerText.replace(/\s+/g, ' ').trim();
    return { label: labelText, value: labelText && value.startsWith(labelText) ? value.slice(labelText.length).trim() : value };
  })).catch(() => []);
}

/**
 * What a field of a record's page (its show page) reads, by its label.
 *
 * Example #1: Then the "Title" field should read "Walking the old town"
 * Example #2: Then the "Status" field should read "published"
 * Example #3: And the "Author" field should read "Chloe Dunn"
 * Example #4: And the "Teaser" field should read "A short look at walking the old town."
 * Example #5: Then the "Views" field should read "12"
 */
Then(/^the "([^"]*)" field should read "([^"]*)"$/, async function (label, value) {
  await onAdmin(this);
  await eventually(this, () => shownFields(this), (list) => list.some((f) => same(f.label, label) && same(f.value, value)), (list) => {
    const field = list.find((f) => same(f.label, label));
    return field
      ? { message: `Expected the "${label}" field to read "${value}", but it reads "${field.value}".`, hint: 'A change that can still be undone shows at once; a refused one goes back when the server answers.' }
      : { message: `The page has no field "${label}". Its fields: ${listed(list.map((f) => f.label))}.`, hint: 'This step reads the fields of a record\'s page (its show page); on a form, use webship-js\'s the "…" field should contain "…".' };
  }, 5000);
});
