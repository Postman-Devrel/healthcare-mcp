---
name: api-changelog
description: Write a changelog entry for an API release by comparing two OpenAPI specs or a diff, and flag breaking changes. Use when the user asks for API release notes or wants to know if a change breaks clients.
---

# API changelog

Compare the old and new versions of the API and write a changelog entry.

1. List what was added, changed, deprecated and removed, one line each, with the method and path.
2. Mark a change as **Breaking** when it does any of these:
   - removes an endpoint, a response property or an enum value
   - adds a required request property or parameter
   - changes a type, a format or an authentication requirement
3. Put breaking changes first, under their own heading, with a one-line migration hint for each.
4. End with the version number and the date. Suggest a major version bump if anything is breaking.

Write for developers who call the API. No marketing language.
