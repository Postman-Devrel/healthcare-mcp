---
name: release-checklist
description: Run the pre-release checklist for an API change. Use right before tagging a release, or when the server instructions point you here.
---

# Release checklist

Go through these checks before tagging an API release. Report each as done, blocked or skipped.

1. The OpenAPI spec lints with no errors.
2. The changelog entry exists and lists every breaking change.
3. Contract tests pass against the staging deployment.
4. Deprecated operations name their replacement.
5. The version number follows the changelog (major bump when something breaks).
