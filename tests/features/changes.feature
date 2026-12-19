@changes
Feature: Changes, their notification, and the server's answer
  As an editor
  I want a change to show at once, with a moment to undo it, and to see when the server refuses it
  So that I can trust what the list shows

  @js-off
  Scenario: The server undoes a change it refuses
    Given I am a logged in user with the "editor" user
    When I open "Posts" in the menu
    And I add the filter "Status"
    And I set the filter "Status" to "Draft"
    And I select the rows "Planning a weekend trip", "Notes on a rainy afternoon"
    Then 2 rows should be selected
    When I apply the bulk action "Publish"
    Then I should see the notification "2 elements updated"
    And the change should be waiting for the server
    And the row "Planning a weekend trip" should show "published" in the "Status" column
    When I wait for the change to reach the server
    Then I should see the error notification "Only an administrator may publish a post."
    And the row "Planning a weekend trip" should show "draft" in the "Status" column
    And the change should not be waiting for the server

  Scenario: A change undone never reaches the server
    Given I am a logged in user with the "administrator" user
    When I open "Posts" in the menu
    And I click "Edit" in the row "Walking the old town"
    And I enter "Webship test renamed" in the "Title" field
    And I save the form
    Then I should see the notification "Element updated"
    And the list should show a row with "Webship test renamed"
    When I undo the change
    Then the list should show a row with "Walking the old town"
    And the list should not show a row with "Webship test renamed"
    When I refresh the data
    Then the list should show a row with "Walking the old town"

  Scenario: A delete that asks first, cancelled, then confirmed
    Given I am a logged in user with the "editor" user
    When I go to "/#/comments/create"
    And I wait for the data to load
    And I choose "Why maps still matter" in the "Post" field
    And I enter "Webship test comment" in the "Author" field
    And I enter "A comment of the test suite." in the "Body" field
    And I save the form
    Then I should see the notification "Element created"
    And the app bar should show the title "Comments"
    When I select the row "Webship test comment"
    And I apply the bulk action "Delete"
    Then I should see the confirmation "Delete comment"
    When I cancel the dialog
    Then the list should show a row with "Webship test comment"
    And 1 row should be selected
    When I apply the bulk action "Delete"
    And I confirm the dialog
    Then I should see the notification "Element deleted"
    And the change should not be waiting for the server
    And the list should not show a row with "Webship test comment"
