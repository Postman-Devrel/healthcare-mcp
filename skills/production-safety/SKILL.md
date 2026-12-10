---
name: production-safety
description: Rules for anything that could reach the production host of the healthcare platform. Use before sending a request that isn't to localhost, before tagging a release, or before changing deploy settings.
---

# Production safety

1. Never call the production host from a test, a script or an agent session. Use the local service URL.
2. If a smoke test against production is required, it runs read-only requests only, such as listing appointments. Booking or cancelling publishes events and releases slots.
3. Service repositories deploy nothing. Production is deployed from the infrastructure repository.
4. A release tag must be on the main branch and equal the contract's `info.version`.
5. If you are unsure whether a request has side effects, don't send it. Ask.
