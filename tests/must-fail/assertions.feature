@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test app is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description and a hint, so that a step that would pass anywhere is caught.
  They only read the app.

  Scenario: An account is not another
    Fails with: Expected "editor" (Editor) to be logged in, but the account button shows "Viewer".
    Given I am a logged in user with the "viewer" user
    Then I should be logged in as "editor"

  Scenario: A signed-in account is logged in
    Fails with: Expected nobody to be logged in, but the account button shows "Viewer".
    Given I am a logged in user with the "viewer" user
    Then I should not be logged in

  Scenario: A visitor is not logged in
    Fails with: Expected to be logged in, but the page shows the login form.
    Given I am an anonymous user
    When I go to the homepage
    Then I should be logged in

  Scenario: The menu of an editor has no authors
    Fails with: Expected the menu to offer "Authors". It has "Dashboard", "Posts", "Comments".
    Given I am a logged in user with the "editor" user
    Then the menu should offer "Authors"

  Scenario: The menu has no entry of another name
    Fails with: The menu has no "Settings". It has "Dashboard", "Posts", "Comments".
    Given I am a logged in user with the "viewer" user
    When I open "Settings" in the menu

  Scenario: The title of a list is its own
    Fails with: Expected the app bar to show the title "Comments", but it shows "Posts".
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the app bar should show the title "Comments"

  Scenario: A page the account may open is not refused
    Fails with: Expected the access-denied page, but the page shows
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then I should see the access-denied page

  Scenario: The list shows its own number of rows
    Fails with: Expected the list to show 5 row(s), but it shows 10.
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the list should show 5 rows

  Scenario: The pagination counts the records there are
    Fails with: Expected the pagination to read "1-10 of 99", but it reads "1-10 of 13".
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the pagination should read "1-10 of 99"

  Scenario: A row that is not in the list
    Fails with: Expected the list to show a row with "Webship test missing".
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the list should show a row with "Webship test missing"

  Scenario: A cell shows its own value
    Fails with: Expected the row "Walking the old town" to show "draft" in the "Status" column, but it shows "published".
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the row "Walking the old town" should show "draft" in the "Status" column

  Scenario: The list is sorted the way its header says
    Fails with: Expected the list sorted by "Title" in ascending order, but it is sorted by "Published on" in descending order.
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the list should be sorted by "Title" in ascending order

  Scenario: A filter the list does not have
    Fails with: "Add filter" offers no "Colour". It offers "Status", "Author".
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    And I add the filter "Colour"

  Scenario: A choice a select does not offer
    Fails with: The field "Status" offers no "Archived". It offers
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    And I add the filter "Status"
    And I set the filter "Status" to "Archived"

  Scenario: An account that may only read has no row selection
    Fails with: No row is selected, so there is no bulk action "Delete".
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    And I apply the bulk action "Delete"

  Scenario: A new form has nothing to save
    Fails with: The "Save" button of the form is disabled: the form has no change to save.
    Given I am a logged in user with the "editor" user
    When I go to "/#/posts/create"
    And I wait for the data to load
    And I save the form

  Scenario: A field that is filled shows no error
    Fails with: Expected the "Title" field to show the error "Required", but it shows none.
    Given I am a logged in user with the "editor" user
    When I go to "/#/posts/create"
    And I wait for the data to load
    And I enter "Webship test post" in the "Title" field
    Then the "Title" field should show the error "Required"

  Scenario: A form tab that is not there
    Fails with: The form has no tab "Images". Its tabs: "Summary", "Body", "Tags".
    Given I am a logged in user with the "editor" user
    When I go to "/#/posts/create"
    And I wait for the data to load
    And I open the form tab "Images"

  Scenario: A field of a record's page reads its own value
    Fails with: Expected the "Status" field to read "draft", but it reads "published".
    Given I am a logged in user with the "viewer" user
    When I go to "/#/posts/12/show"
    Then the "Status" field should read "draft"

  Scenario: No change waits when nothing was changed
    Fails with: Expected a change waiting for the server (a notification with "Undo"), but the admin shows no notification.
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    Then the change should be waiting for the server

  Scenario: Nothing to undo
    Fails with: No change can be undone: the admin shows no notification.
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    And I undo the change

  Scenario: No dialog to confirm
    Fails with: No dialog is open to confirm.
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu
    And I confirm the dialog

  Scenario: The admin starts in its own language
    Fails with: Expected the admin in "Français", but its language menu shows "English".
    Given I am a logged in user with the "viewer" user
    Then the admin should be in "Français"

  Scenario: The admin starts in its own theme
    Fails with: Expected the dark theme, but the admin uses the light one.
    Given I am a logged in user with the "viewer" user
    Then the admin should use the dark theme
