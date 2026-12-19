<p align="center"><img src="https://raw.githubusercontent.com/webship/react-admin-steps/2.0.x/assets/logo.svg" alt="React Admin logo" width="160"></p>

# react-admin-steps

[![Test](https://github.com/webship/react-admin-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/react-admin-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/react-admin-steps) · [GitHub](https://github.com/webship/react-admin-steps) · [Issues](https://github.com/webship/react-admin-steps/issues) · [Changelog](https://github.com/webship/react-admin-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing admin apps built with React Admin, the single-page admin framework, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. An admin of the framework is one page that asks its server for every list and form after it loads, and
shows a change at once, with a moment to undo it, before the change reaches the server. The framework gives every
admin the same frame and the same parts, so the pack covers them:

- **the session**: the login page and its refusal, who is logged in (the account button of the app bar), logging out,
  and a session that lasts across a page load;
- **the frame**: the menu (only what the account may open), the title of the app bar, the access-denied and the
  not-found pages, the light and dark themes, and the language menu;
- **lists**: rows and cells, the search box, filters added, set and removed, the sort of a column, the pagination,
  the selection of rows and the bulk actions;
- **forms**: typed values, choices of select and autocomplete inputs, the error of a field (the form's own rules and
  the server's), the tabs of a form and their error mark, repeated fields (add and remove an item), saving; and the
  fields of a record's page;
- **notifications and confirmations**: the message after a change or a refusal, a change that waits for the server
  with its "Undo", the server's refusal that puts the page back, and the dialog an action asks first.

Every step waits on the admin's own signal: the loading indicator of its app bar, shown while any request of the page
runs, and gone for a moment before a step reads the page. A change that can be undone waits in its notification;
`When I wait for the change to reach the server` waits for that notification to close and for the server's answer. No
step waits on the clock, and none waits for the network to go quiet.

No step phrase names the framework: a scenario reads `When I apply the bulk action "Publish"` and `Then I should see
the error notification "Only an administrator may publish a post."`.

React Admin is under the MIT licence. The pack's test app (in [`site/`](site)) is our own small admin on the skeleton
the framework's own tool makes (`create-react-admin`, with the simple REST data provider): posts, comments and
authors, a session with three roles, two languages and the dark theme, and a small Node.js server of ours for its REST
API and its rules.

CI builds that app with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push and
pull request (Node.js 24 and 26), checks after each run that the app holds what it held before, then runs the
assertions that must fail. See [The test app](#the-test-app) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in an account of the users registry, by its handle. The first time in a run through the login form, then by putting its session back |
| `When I log in as "viewer" with the login form` | A new session through the login page; fails when the admin refuses it |
| `When I log in with the username "viewer" and the password "…"` | Sends the login form as typed and asserts nothing: for scenarios about the login itself |
| `Given I am an anonymous user` | webship-js's own: the browser forgets its session |
| `Then I should be logged in as "editor"` / `Then I should be logged in` / `should not be logged in` | The name the account button of the app bar shows, or the login page |
| `When I log out` | "Logout" in the account menu |

```gherkin
Scenario: An editor logs in and out
  Given I am an anonymous user
  When I go to the homepage
  And I log in as "editor" with the login form
  Then I should be logged in as "editor"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. The app runs
in one DDEV project (one web container with Node.js 24, capped at 1 GB: the production build needs about 350 MB, the
running app about 100 MB).

**1. The app.** Either way makes the same app: the skeleton of the framework's release 5.15.9 with the test app, built
for production, and the accounts `administrator`, `editor` and `viewer` (see [Users and roles](#users-and-roles)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/react-admin-steps.git
SITE_DIR="$PWD/admin-app" react-admin-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://reactadminsteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
framework builds the same app in a sites folder and wires this pack into the testing setup of the site. Its accounts
are the same three, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-react-admin --with-needs
bash core/scripts/plugins.sh --activate react-admin --with-needs
bash core/scripts/plugins.sh --install react-admin
bash dev/cmd-react-admin-project.sh reactadminsite --install --add-users
bash dev/cmd-tools-testing.sh reactadminsite --run
```

That app answers at `https://reactadminsite.ddev.site`.

**2. A test project.**

```bash
mkdir admin-tests && cd admin-tests
npm init -y
npm install --save-dev webship-js @webship-js/react-admin-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/react-admin-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://reactadminsteps.ddev.site',
  users: {
    // name: what the account button of the app bar shows for the account.
    administrator: { username: 'administrator', name: 'Administrator', password: process.env.CMS_ADMINISTRATOR_PASSWORD || 'dD.123123ddd' },
    editor: { username: 'editor', name: 'Editor', password: process.env.CMS_EDITOR_PASSWORD || 'dD.123123ddd' },
    viewer: { username: 'viewer', name: 'Viewer', password: process.env.CMS_VIEWER_PASSWORD || 'dD.123123ddd' },
  },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

Browser console noise: the browser logs "Failed to load resource" for each answer of the API that refuses (401 for a
wrong password, 403, 400, 500). The features about those refusals carry `@js-off`; nothing else is left out. This
repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/react-admin-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The posts
  Scenario: A search narrows the list
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    And I search the list for "garden"
    Then the list should show 1 row
    And the list should show a row with "Getting started with the garden"
    And the pagination should read "1-1 of 1"
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://reactadminsteps.ddev.site npx cucumber-js
LAUNCH_URL=https://reactadminsite.ddev.site npx cucumber-js       # the Workspace's app
npx cucumber-js tests/features/lists.feature                      # one feature
CUCUMBER_TAGS=@forms npx cucumber-js                              # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/react-admin-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-react-admin`](https://github.com/webship/workspace-react-admin) plugin builds an app and wires
this pack into its tests: see [its Install section](https://github.com/webship/workspace-react-admin#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### The session and the frame

| Step | What it does |
| --- | --- |
| `When I wait for the data to load` | The admin shows, and its loading indicator is gone (the pack's steps wait so on their own; this one is for webship-js's steps) |
| `When I refresh the data` | The "Refresh" button of the app bar |
| `When I open "Posts" in the menu` / `Then the menu should offer "Authors"` (`should not offer`) | The menu of the side bar |
| `Then the app bar should show the title "Create Post"` | The title of the page |
| `Then I should see the access-denied page` / `the not-found page` (`should not see`) | The pages of the frame |
| `When I switch to the dark theme` (`light`) / `Then the admin should use the dark theme` | The theme button of the app bar, and the colour of the page |
| `When I choose the language "Français"` / `Then the admin should be in "Français"` | The language menu of the app bar |

### Lists

| Step | What it does |
| --- | --- |
| `Then the list should show 10 rows` / `Then the list should show a row with "…"` (`should not show`) | The rows of the page of the list |
| `Then the row "…" should show "draft" in the "Status" column` | A cell, by the row's text and the column's header |
| `When I open the row "…"` / `When I click "Edit" in the row "…"` | A click on a row, or on a button of the row |
| `When I search the list for "garden"` | The search box; waits for the list of the text |
| `When I add the filter "Status"` / `When I set the filter "Status" to "Draft"` / `When I remove the filter "Status"` | The filters of the list |
| `When I sort the list by "Title"` / `Then the list should be sorted by "Title" in ascending order` | The column headers, and the rows checked against them |
| `Then the pagination should read "1-10 of 13"` / `When I go to page 2 of the list` (`the next page`, `the previous page`) | The pagination |
| `When I select the row "…"` / `When I select the rows "…", "…"` / `When I select all the rows of the page` | The checkboxes of the rows |
| `Then 2 rows should be selected` / `When I apply the bulk action "Delete"` | The bulk actions bar |

### Forms and records

| Step | What it does |
| --- | --- |
| `When I enter "…" in the "Title" field` | A text field by its label (the "*" of a required field aside) |
| `When I choose "Ben Carter" in the "Author" field` | A select or an autocomplete input |
| `Then the "Title" field should show the error "Required"` / `should not show an error` | The error under a field: the form's rules, or the server's |
| `When I open the form tab "Body"` / `Then the form tab "Body" should show an error` | The tabs of a form |
| `When I add an item to "Tags"` / `When I remove item 2 of "Tags"` / `Then "Tags" should have 1 item` | Repeated fields |
| `When I save the form` / `Then the form should be ready to save` (`should not be`) | The "Save" button; it is off until a field changes |
| `Then the "Author" field should read "Chloe Dunn"` | A field of a record's page (its show page) |

### Notifications and confirmations

| Step | What it does |
| --- | --- |
| `Then I should see the notification "Element created"` / `the error notification "…"` | A notification |
| `Then I should not see a notification` / `should not see the notification "…"` | None, or none with the text |
| `Then the change should be waiting for the server` (`should not be`) | A notification with "Undo" holds a change |
| `When I undo the change` | "Undo": the change never reaches the server |
| `When I wait for the change to reach the server` | The notification closes, the server answers (a refusal shows, and the page goes back) |
| `Then I should see the confirmation "Delete comment"` / `When I confirm the dialog` / `When I cancel the dialog` | The dialog an action asks first |

Visiting a page and the text of a page are webship-js's own steps (`I go to "/#/posts/create"`, `I should see`,
`I reload the page`).

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario adds, it deletes**: name what a scenario adds "Webship test …". A record changed in a scenario is
  one it made, or the change is undone.
- **The app runs in production mode**, as a live admin does (`vite build`).
- **The admin's own preferences start from their defaults**: the store of the admin (list filters, theme, language)
  lives in the browser, and each scenario starts with a fresh one.

## What the app does that a suite meets

- The admin keeps a list's search, filters, sort and page in the address, and in its store until the account logs out.
- The search waits for a short pause in the typing before it asks the server.
- A change of a record or a bulk action shows at once, with "Undo" in its notification, and goes to the server when
  the notification closes (about five seconds). A refusal of the server then shows as an error notification, and the
  list goes back to what the server holds.
- A delete of a comment asks first and waits for the server (no "Undo").
- A form's "Save" button is off until a field changes; a save with a field that breaks its rules shows "The form is not
  valid. Please check for errors", the error under each field, and an error mark on each tab that holds one.
- A refusal of the server for a field (a title that exists) shows under the field; a failure of the server that says
  nothing reaches the page as "Server communication error".
- The labels of the app bar's buttons change with the language: the steps find the buttons by their place and their
  parts, not by their English labels.

## Users and roles

The accounts this suite logs in as. The server keeps them with a hash of the password.

| User | Role | What they can do |
| --- | --- | --- |
| `administrator` | administrator | Read and change everything, publish posts, see the authors |
| `editor` | editor | Read the posts and comments, change them, but not publish a post |
| `viewer` | viewer | Read the posts and comments |

## The test app

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the app in a DDEV
project of type `generic` (the framework has no DDEV type of its own), with no database container, the web container
capped at 1 GB:

1. `create-react-admin` at release 5.15.9, the skeleton of the framework's own tool with the simple REST data
   provider, and the framework's packages pinned to the same release (plus its French messages);
2. the test app of [`site/app`](site/app) over it: the resources posts (a list with a search, filters, a bulk
   "Publish", a form with three tabs, a show page), comments (a delete that asks first) and authors (for an
   administrator only), the session with its roles, English and French, and a dashboard;
3. `vite build`, served with the REST API by [`site/server/server.mjs`](site/server/server.mjs) (Node.js only, no
   package) as a daemon of the web container on port 3000 (the router sends the project's address to it); the data is
   `data/db.json` of the project, seeded from [`site/server/seed.json`](site/server/seed.json) (13 posts, 6 comments,
   3 authors);
4. the server's rules: an editor may not publish a post, a viewer may not change anything, a post title is unique, and
   a post titled "Webship test server failure" makes the server fail on purpose;
5. the accounts, written by [`site/bin/accounts.mjs`](site/bin/accounts.mjs) from a file only its owner reads, which it
   deletes.

The test app ships in the npm package too (`site/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `ADMIN_VERSION`, `ACCOUNT_PASSWORD`, `MEMORY_LIMIT`, `START_LOCK`;
`ACCOUNTS_ONLY=1` writes the accounts again, `REMOVE_ACCOUNTS=1` removes them, `COUNTS_ONLY=1` prints what the app holds.

## Not covered

- Other data providers and auth providers: the steps read what the framework draws, so they hold on any, but CI proves
  the simple REST provider and a token session only.
- The framework's paid modules, its other UI kits, and admins that replace the default layout (the steps need its app
  bar, its menu and its loading indicator).
- Rich text inputs, file inputs, date pickers beyond typing a date, the infinite list of a phone's width, and real-time
  updates.
- The development server: CI proves the production build only.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: the "Ra" mark of React Admin, from [marmelab/react-admin](https://github.com/marmelab/react-admin)
(`docs/_includes/ra-monochrome.svg`, MIT, commit a679798), filled with the colour of the project's own logo (#00023B).
