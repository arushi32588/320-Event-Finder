AI Usage – Kaustubha Vohra

Overview

I mainly used ChatGPT as a reference tool while working on Event Finder. My questions were mostly related to GitHub workflows, managing branches, understanding the existing database structure, and clarifying certain PostgreSQL and Supabase concepts.

1. Working with Git and GitHub

Question: How should I manage my changes when multiple team members are working on the same repository?

Summary: Work on a separate branch instead of making changes directly to main. Commit changes related to the assigned task, push the branch to GitHub, and open a pull request. This allows changes to be reviewed before they are merged into the main branch.

Question: How can I check which files I have modified before committing?

Summary: git status shows modified, staged, and untracked files, while git diff shows the actual changes made to tracked files. These commands are useful for making sure unrelated files are not accidentally included in a commit.

Question: What should I do if my local repository is behind the main branch but I have local changes that I don't want to lose?

Summary: Check the current status of the repository first. Local changes can be committed or temporarily stored using git stash. After updating the local main branch, the saved changes can be restored when needed.

2. Understanding the Database Structure

Question: What is the difference between the schema.sql file and the migration files in Supabase?

Summary: The schema file defines the initial structure of the database, while migration files record changes made as the application develops. Looking at the schema alone may not provide the complete current database structure because additional tables, columns, and constraints can be introduced through migrations.

Question: How do foreign keys help maintain relationships between different tables?

Summary: Foreign keys connect records across tables and prevent references to records that do not exist. For example, an event review references both a user and an event. Foreign keys help ensure that these relationships remain consistent.

Question: How should I represent saved events and RSVPs in an ER diagram?

Summary: Both features connect users with events. Since a user can interact with multiple events and an event can have multiple users, separate tables are used to represent these relationships. Each table contains foreign keys referencing the corresponding user and event. Reflection

AI was useful as a reference when I needed clarification on Git commands, collaborative development workflows, and database relationships. 
