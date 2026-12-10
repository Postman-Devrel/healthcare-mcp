#!/usr/bin/env bash
# Verify every listed skill of an MCP server. Exit 1 if any skill fails.
# Usage: scripts/verify-all-skills.sh <mcp-url>
set -uo pipefail
URL="${1:?usage: verify-all-skills.sh <mcp-url>}"
uris="$(postman mcp skills list --url "$URL" --json | python3 -c 'import json,sys; [print(s["uri"]) for s in json.load(sys.stdin)["skills"]]')" || exit 1
[ -n "$uris" ] || { echo "no skills listed"; exit 1; }
failed=0
while IFS= read -r uri; do
  if postman mcp skills verify "$uri" --url "$URL" >/dev/null; then echo "verified  $uri"; else echo "FAILED    $uri"; failed=1; fi
done <<< "$uris"
exit $failed
