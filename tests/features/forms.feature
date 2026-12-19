@forms
Feature: The forms
  As an editor
  I want a form to tell me what is wrong before and after it is saved
  So that only a valid record reaches the server

  Background:
    Given I am a logged in user with the "editor" user
    When I go to "/#/posts/create"
    And I wait for the data to load

  Scenario: A new form waits for a change before it can be saved
    Then the app bar should show the title "Create Post"
    And the form should not be ready to save
    When I enter "Webship test post" in the "Title" field
    Then the form should be ready to save

  Scenario: The fields that break their rules, on every tab
    When I enter "Webship test post" in the "Title" field
    And I save the form
    Then I should see the error notification "The form is not valid"
    And the "Author" field should show the error "Required"
    And the "Title" field should not show an error
    And the form tab "Summary" should show an error
    And the form tab "Body" should show an error
    But the form tab "Tags" should not show an error
    When I open the form tab "Body"
    Then the "Body" field should show the error "Required"

  @js-off
  Scenario: The server refuses a title that exists
    When I enter "Walking the old town" in the "Title" field
    And I choose "Ben Carter" in the "Author" field
    And I open the form tab "Body"
    And I enter "A body." in the "Body" field
    And I save the form
    Then the app bar should show the title "Create Post"
    When I open the form tab "Summary"
    Then the "Title" field should show the error "A post with this title exists."

  @js-off
  Scenario: A failure of the server is shown, and nothing is saved
    When I enter "Webship test server failure" in the "Title" field
    And I choose "Ben Carter" in the "Author" field
    And I open the form tab "Body"
    And I enter "A body." in the "Body" field
    And I save the form
    Then I should see the error notification "Server communication error"
    And the app bar should show the title "Create Post"

  Scenario: A record made with every kind of field, then deleted
    When I enter "Webship test post" in the "Title" field
    And I choose "Draft" in the "Status" field
    And I choose "Ben Carter" in the "Author" field
    And I open the form tab "Body"
    And I enter "The body of a test post." in the "Body" field
    And I open the form tab "Tags"
    And I add an item to "Tags"
    And I add an item to "Tags"
    Then "Tags" should have 2 items
    When I remove item 2 of "Tags"
    Then "Tags" should have 1 item
    When I enter "webship" in the "Tag" field
    And I save the form
    Then I should see the notification "Element created"
    And the app bar should show the title "Post Webship test post"
    When I open "Posts" in the menu
    And I search the list for "Webship test post"
    Then the row "Webship test post" should show "Ben Carter" in the "Author" column
    When I select the row "Webship test post"
    And I apply the bulk action "Delete"
    Then I should see the notification "Element deleted"
    When I wait for the change to reach the server
    And I refresh the data
    Then the list should show 0 rows
