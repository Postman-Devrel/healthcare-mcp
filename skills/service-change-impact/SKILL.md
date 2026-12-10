---
name: service-change-impact
description: Work out which services a change to one service's API or events can break. Use before editing an OpenAPI contract, an HTTP path or a published event in any service of the healthcare platform.
---

# Service change impact

Each service describes itself in a `service.yaml`: its port, the services it calls over HTTP (`http_deps`), the events it `publishes` and the events it `subscribes` to.

1. Name the service you are changing and what changes: an HTTP path, a response field, or an event payload.
2. Open `references/service-map.md` and find the service. If it isn't listed, read its `service.yaml`.
3. For an HTTP change, every service that lists yours in `http_deps` is a consumer. For an event change, every service that lists the event in `subscribes` is a consumer.
4. Mark each change as breaking or not: removing or renaming a field, adding a required field, or changing a type is breaking.
5. Fill in `templates/impact-note.md` and put it in the pull request description.

If a breaking change has consumers, don't ship it in one step. Add the new field next to the old one first.
