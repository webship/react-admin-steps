'use strict';

// Notifications and confirmations: the message after a change or a refusal,
// a change that waits in its notification (with "Undo") before it reaches the
// server, undoing it, and the confirmation dialog an action asks first.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  same,
  eventually,
  settled,
  onAdmin,
  notifications,
  waitingChange,
  dialog,
} = require('./admin-helpers');

function said(list) {
  return list.length ? listed(list.map((n) => `${n.text} (${n.kind})`)) : 'no notification';
}

/**
 * A notification of the admin with a text ("Element updated", a refusal of
 * the server), or an error notification only.
 *
 * Example #1: Then I should see the notification "Element created"
 * Example #2: Then I should see the error notification "Only an administrator may publish a post."
 * Example #3: And I should see the notification "2 elements updated"
 * Example #4: And we should see the error notification "Invalid username or password."
 * Example #5: Then we should see the notification "Element deleted"
 */
Then(/^(I |we )*should see the (error )?notification "([^"]*)"$/, async function (pronounCase, errorCase, text) {
  await onAdmin(this);
  const match = (n) => (same(n.text, text) || clean(n.text).toLowerCase().includes(clean(text).toLowerCase())) && (!errorCase || n.kind === 'error');
  await eventually(this, () => notifications(this), (list) => list.some(match), (list) => ({
    message: `Expected the ${errorCase ? 'error ' : ''}notification "${text}", but the admin shows ${said(list)}.`,
    hint: 'A notification closes after a few seconds: assert it right after the action. A refusal of the server comes once a change that can be undone reaches the server.',
  }));
});

/**
 * No notification shows (any more), or none with a text.
 *
 * Example #1: Then I should not see a notification
 * Example #2: Then I should not see the notification "Element deleted"
 * Example #3: And we should not see a notification
 * Example #4: And I should not see the notification "Server communication error"
 * Example #5: Then we should not see the notification "Element updated"
 */
Then(/^(I |we )*should not see (?:a notification|the notification "([^"]*)")$/, async function (pronounCase, text) {
  await onAdmin(this);
  const match = (n) => !text || clean(n.text).toLowerCase().includes(clean(text).toLowerCase());
  await eventually(this, () => notifications(this), (list) => !list.some(match), (list) => ({
    message: `Expected no ${text ? `notification "${text}"` : 'notification'}, but the admin shows ${said(list)}.`,
    hint: 'A notification closes after a few seconds; one that holds a change that can be undone closes when the change goes to the server.',
  }));
});

/**
 * A change shown at once that has not reached the server yet: its
 * notification offers "Undo".
 *
 * Example #1: Then the change should be waiting for the server
 * Example #2: Then the change should not be waiting for the server
 * Example #3: And the change should be waiting for the server
 * Example #4: And the change should not be waiting for the server
 * Example #5: Then the change should be waiting for the server
 */
Then(/^the change should( not)* be waiting for the server$/, async function (notCase) {
  await onAdmin(this);
  const wanted = !notCase;
  await eventually(this, () => notifications(this), (list) => waitingChange(list) === wanted, (list) => ({
    message: wanted ? `Expected a change waiting for the server (a notification with "Undo"), but the admin shows ${said(list)}.` : `Expected no change waiting for the server, but a notification still offers "Undo": ${said(list)}.`,
    hint: 'A change that can be undone waits in its notification, and goes to the server when the notification closes (I wait for the change to reach the server).',
  }), wanted ? 5000 : undefined);
});

/**
 * Undo the change that waits in its notification ("Undo"): it never reaches
 * the server, and the page shows the data as it was.
 *
 * Example #1: When I undo the change
 * Example #2: When we undo the change
 * Example #3: And I undo the change
 * Example #4: And we undo the change
 * Example #5: Then I undo the change
 */
When(/^(I |we )*undo the change$/, async function (pronounCase) {
  await onAdmin(this);
  const list = await notifications(this);
  if (!waitingChange(list)) {
    throw friendly({ message: `No change can be undone: the admin shows ${said(list)}.`, hint: 'Undo right after the change: its notification closes after a few seconds, and the change goes to the server.' });
  }
  await this.page.locator('.MuiSnackbar-root [role=alert] button').filter({ hasText: /^\s*undo\s*$/i }).first().click();
  await eventually(this, () => notifications(this), (l) => !waitingChange(l), () => ({ message: 'The notification still offers "Undo" after it was pressed.', hint: 'Check the notification.' }));
  await settled(this);
});

/**
 * Wait until the change shown at once has reached the server: its
 * notification (with "Undo") has closed and the server has answered. A
 * refusal of the server then shows as an error notification, and the page
 * goes back to the data as it was.
 *
 * Example #1: When I wait for the change to reach the server
 * Example #2: When we wait for the change to reach the server
 * Example #3: And I wait for the change to reach the server
 * Example #4: And we wait for the change to reach the server
 * Example #5: Then I wait for the change to reach the server
 */
When(/^(I |we )*wait for the change to reach the server$/, { timeout: 60000 }, async function (pronounCase) {
  await onAdmin(this);
  await eventually(this, () => notifications(this), (list) => !waitingChange(list), (list) => ({
    message: `The change did not go to the server: a notification still offers "Undo" (${said(list)}).`,
    hint: 'A notification with "Undo" closes on its own after a few seconds; a page that keeps it open (a hover over it) holds the change.',
  }), Math.max(budget(this), 15000));
  await settled(this);
});

/**
 * The confirmation an action asks before it runs: a dialog with its title
 * ("Delete comment", "Delete 2 comments").
 *
 * Example #1: Then I should see the confirmation "Delete comment"
 * Example #2: Then I should see the confirmation "Delete 2 comments"
 * Example #3: And we should see the confirmation "Delete comment"
 * Example #4: And I should see the confirmation "Delete post Walking the old town"
 * Example #5: Then we should see the confirmation "Delete 2 comments"
 */
Then(/^(I |we )*should see the confirmation "([^"]*)"$/, async function (pronounCase, title) {
  await eventually(this, () => dialog(this), (d) => d && (same(d.title, title) || clean(d.title).toLowerCase().includes(clean(title).toLowerCase())), (d) => ({
    message: d ? `Expected the confirmation "${title}", but the dialog says "${d.title || d.text}".` : `Expected the confirmation "${title}", but no dialog is open.`,
    hint: 'An action asks first only when it is made to wait for the server (no "Undo"); one that can be undone runs at once and shows its notification.',
  }), 5000);
});

/**
 * Answer the confirmation dialog: confirm the action (its "Confirm" button)
 * or cancel it. Confirming waits for the server's answer.
 *
 * Example #1: When I confirm the dialog
 * Example #2: When I cancel the dialog
 * Example #3: And we confirm the dialog
 * Example #4: And we cancel the dialog
 * Example #5: Then I confirm the dialog
 */
When(/^(I |we )*(confirm|cancel) the dialog$/, async function (pronounCase, answer) {
  const open = await dialog(this);
  if (!open) throw friendly({ message: `No dialog is open to ${answer}.`, hint: 'An action asks first only when it is made to wait for the server.' });
  const box = this.page.locator('[role=dialog]:visible').first();
  const button = answer === 'confirm'
    ? box.locator('button.ra-confirm').or(box.locator('button').filter({ hasText: /^\s*(confirm|yes|ok|delete)\s*$/i })).first()
    : box.locator('button').filter({ hasText: /^\s*(cancel|no)\s*$/i }).first();
  if (!(await button.count())) throw friendly({ message: `The dialog "${open.title}" has no button to ${answer}. It has ${listed(open.buttons)}.`, hint: 'Check the dialog.' });
  await button.click();
  await eventually(this, () => dialog(this), (d) => !d, () => ({ message: `The dialog "${open.title}" stayed open after "${answer}".`, hint: 'A refusal of the server keeps it; read the notification.' }));
  await settled(this);
});
