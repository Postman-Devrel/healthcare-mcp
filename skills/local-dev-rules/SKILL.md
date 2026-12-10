---
name: local-dev-rules
description: Run, test and call a healthcare platform service locally without touching production. Use when the user asks to start a service, run its tests or send a request to it.
---

# Local development rules

1. Each service has its own port in `service.yaml`. `appointments-service` listens on 8600, so its base URL is `http://localhost:8600`.
2. Start it with `AUTH_DISABLED=1 python -m app.main`, and point `DATABASE_URL` at any local Postgres.
3. Run the tests with `pytest -q`. They use an in-memory fake database and need no Postgres.
4. Requests and collections use `{{baseUrl}}` set to the local URL. Never put a production host in a collection, a script or a test.
5. Peers are other services on their own ports. If a call needs one that isn't running, stop and say which one.
