---
name: openapi-review
description: Review an OpenAPI 3.x spec for naming, error handling, security and breaking-change risk. Use when the user asks to review, audit or lint an OpenAPI or Swagger file before it ships.
---

# OpenAPI review

Review the spec the user points at, and produce a short report.

1. Read the spec end to end. Note the OpenAPI version, the servers, and the number of paths and operations.
2. Walk through `references/checklist.md` and mark each item pass, fail or not applicable. Quote the path and operation for every failure.
3. Fill in `templates/review-report.md` with the results. Keep the summary to five lines or less.
4. Rank the failures: breaking-change risk first, then security, then naming and consistency.

Do not rewrite the spec unless the user asks. Report what you found and why it matters.
