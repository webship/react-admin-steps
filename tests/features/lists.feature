@lists
Feature: The lists
  As a person who looks for records
  I want to search, filter, sort and page through a list
  So that I find a record among many

  Background:
    Given I am a logged in user with the "viewer" user
    When I open "Posts" in the menu

  Scenario: A list shows one page at a time
    Then the app bar should show the title "Posts"
    And the list should show 10 rows
    And the pagination should read "1-10 of 13"
    When I go to page 2 of the list
    Then the list should show 3 rows
    And the pagination should read "11-13 of 13"
    When I go to the previous page of the list
    Then the pagination should read "1-10 of 13"

  Scenario: A search narrows the list
    When I search the list for "garden"
    Then the list should show 1 row
    And the list should show a row with "Getting started with the garden"
    And the pagination should read "1-1 of 1"
    When I search the list for ""
    Then the pagination should read "1-10 of 13"

  Scenario: A filter added, set and removed
    When I add the filter "Status"
    And I set the filter "Status" to "Draft"
    Then the pagination should read "1-4 of 4"
    And the row "Planning a weekend trip" should show "draft" in the "Status" column
    When I add the filter "Author"
    And I set the filter "Author" to "Ben Carter"
    Then the pagination should read "1-3 of 3"
    And the list should show a row with "Notes on a rainy afternoon"
    When I remove the filter "Author"
    And I remove the filter "Status"
    Then the pagination should read "1-10 of 13"

  Scenario: A column header sorts the list
    Then the list should be sorted by "Published on" in descending order
    When I sort the list by "Title"
    Then the list should be sorted by "Title" in ascending order
    When I sort the list by "Title"
    Then the list should be sorted by "Title" in descending order
    When I sort the list by "Views"
    Then the list should be sorted by "Views" in ascending order

  Scenario: A record opens from its row
    When I open the row "Walking the old town"
    Then the app bar should show the title "Post Walking the old town"
    And the "Title" field should read "Walking the old town"
    And the "Author" field should read "Chloe Dunn"
    And the "Status" field should read "published"

  Scenario: An account that may only read sees no way to change a record
    Then I should not see "Create"
    When I search the list for "garden"
    Then the list should show a row with "Getting started with the garden"
    And I should not see "Edit"
