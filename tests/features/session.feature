@session
Feature: The session and the frame of the admin
  As a person who uses the admin
  I want to log in and out, and see only what my account may open
  So that the admin knows who I am and keeps the rest from me

  @js-off
  Scenario: A wrong password is refused on the login page
    Given I am an anonymous user
    When I go to the homepage
    Then I should not be logged in
    When I log in with the username "editor" and the password "wrong-password"
    Then I should see the error notification "Invalid username or password."
    And I should not be logged in

  Scenario: An account logs in with the login form and logs out again
    Given I am an anonymous user
    When I go to the homepage
    And I log in as "editor" with the login form
    Then I should be logged in as "editor"
    And I should see "Welcome to the Webship test admin"
    When I log out
    Then I should not be logged in

  Scenario: The session lasts across a page load
    Given I am a logged in user with the "viewer" user
    When I reload the page
    Then I should be logged in as "viewer"

  Scenario: The menu offers what the account may open
    Given I am a logged in user with the "administrator" user
    Then the menu should offer "Posts"
    And the menu should offer "Authors"
    When I open "Authors" in the menu
    Then the app bar should show the title "Authors"
    And the list should show a row with "Ada Brook"

  Scenario: An account opens a page it may not open
    Given I am a logged in user with the "editor" user
    Then the menu should offer "Comments"
    But the menu should not offer "Authors"
    When I go to "/#/authors"
    Then I should see the access-denied page

  Scenario: An address the admin has no page for
    Given I am a logged in user with the "viewer" user
    When I go to "/#/webship-test-no-such-page"
    Then I should see the not-found page
    And I should not see the access-denied page

  Scenario: The theme and the language of the admin
    Given I am a logged in user with the "viewer" user
    Then the admin should use the light theme
    And the admin should be in "English"
    When I switch to the dark theme
    Then the admin should use the dark theme
    When I choose the language "Français"
    Then the admin should be in "Français"
    And I should see "Tableau de bord"
    When I reload the page
    Then the admin should use the dark theme
    And the admin should be in "Français"
    When I switch to the light theme
    And I choose the language "English"
    Then the admin should use the light theme
    And the admin should be in "English"
