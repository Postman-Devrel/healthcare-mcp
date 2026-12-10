# mcp-skills-demo

A small MCP server that publishes skills for a fictional healthcare platform  over MCP (the `io.modelcontextprotocol/skills` extension, SEP-2640). It exists so you can try `postman mcp skills ...` on a server you control, including a server whose content does not match its manifest.

Node.js 18 or later, no dependencies, no `npm install`. It listens on `127.0.0.1` only.

## Run it

```bash
node server.js                 # http://127.0.0.1:3000/mcp
node server.js --port 4000     # another port
node server.js --sse           # answer as text/event-stream instead of JSON
```

Every JSON-RPC method the client sends is logged to stderr.

## Try it with the Postman CLI (1.98.0 or later)

```bash
postman mcp inspect --url http://127.0.0.1:3000/mcp
postman mcp skills list --url http://127.0.0.1:3000/mcp
postman mcp skills verify appointment-management --url http://127.0.0.1:3000/mcp
postman mcp skills read appointment-management references/appointment-lifecycle.md --url http://127.0.0.1:3000/mcp
```

## The three skills

| Skill | Files | Listed in `skills/list` |
|-------|-------|-------------------------|
| `appointment-management` | `SKILL.md`, `references/appointment-lifecycle.md`, `templates/appointment-confirmation.md` | yes |
| `claim-denial-follow-up` | `SKILL.md` | yes |
| `patient-privacy` | `SKILL.md` | **no**. Reachable with `skills/get` on `skill://patient-privacy/SKILL.md`, and named in the server `instructions` |

The manifest (SHA-256 digest and size per file) is computed at startup from the files in `skills/`.

## Failure modes

```bash
# The manifest keeps the original digest, resources/read serves a modified file.
node server.js --tamper appointment-management/references/appointment-lifecycle.md
# Same, but the file keeps its size, so only the digest differs.
node server.js --tamper appointment-management/references/appointment-lifecycle.md --tamper-same-size
# Tamper with SKILL.md: verify stops there and reads nothing else.
node server.js --tamper appointment-management/SKILL.md
# Two skills named appointment-management (skills/ and skills-extra/legacy/): the CLI exits 7 on the bare name.
node server.js --duplicate-name
```

The tampered copy is the original plus a line starting with `TAMPERED:`. It is harmless and easy to spot.

## Tests

```bash
./smoke.sh            # curl: protocol checks, then recompute every digest with sha256 (all must match)
./smoke.sh --tamper   # exactly one file must NOT match
scripts/verify-all-skills.sh http://127.0.0.1:3000/mcp   # CI-style check, exit 1 if any skill fails
```

`.github/workflows/verify-skills.yml` runs the last one on pull requests. It has not been run on a GitHub runner, only the script locally.

## What this server does not do

- No `directoryRead`, so `postman mcp skills dir` exits 8.
- No tools, prompts or events. Legacy handshake (`initialize`) only. The CLI probes `server/discover` first, gets "Method not found", and falls back to `initialize`.
- Digests prove the server delivered what it published. They say nothing about whether the content is safe.

Never expose this server beyond localhost: `--tamper` is meant for demos.
