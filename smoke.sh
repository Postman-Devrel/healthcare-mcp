#!/usr/bin/env bash
# Smoke test with curl. Starts the server itself, then checks the protocol and the digests.
#   ./smoke.sh            normal mode: every digest must match
#   ./smoke.sh --tamper   tamper mode: exactly the tampered file must NOT match
set -u
cd "$(dirname "$0")"
PORT="${PORT:-3917}"
URL="http://127.0.0.1:$PORT/mcp"
TAMPER_FILE="openapi-review/references/checklist.md"
MODE=normal; ARGS=(--port "$PORT")
if [ "${1:-}" = "--tamper" ]; then MODE=tamper; ARGS+=(--tamper "$TAMPER_FILE"); fi

sha() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
fail=0
ok()  { echo "ok    $*"; }
bad() { echo "FAIL  $*"; fail=1; }

python3 server.py "${ARGS[@]}" 2>/dev/null & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for _ in $(seq 1 30); do curl -s -o /dev/null "$URL" && break; sleep 0.1; done

TMP="$(mktemp -d)"
post() { # $1 = JSON body ; extra curl args after
  local body="$1"; shift
  curl -s -X POST "$URL" -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
       ${SESSION:+-H "mcp-session-id: $SESSION"} "$@" -d "$body"
}
jget() { python3 -c 'import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1]))' "$1"; }

# 1. initialize -> session id
curl -s -D "$TMP/h" -o "$TMP/init.json" -X POST "$URL" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}'
SESSION="$(grep -i '^mcp-session-id:' "$TMP/h" | awk '{print $2}' | tr -d '\r')"
[ -n "$SESSION" ] && ok "initialize returns mcp-session-id" || bad "no mcp-session-id"
[ "$(jget 'd["result"]["capabilities"]["extensions"]' <"$TMP/init.json")" = "{'io.modelcontextprotocol/skills': {}}" ] \
  && ok "skills extension declared, no directoryRead" || bad "extension declaration"
jget 'd["result"]["instructions"]' <"$TMP/init.json" | grep -q 'skill://release-checklist/SKILL.md' \
  && ok "instructions mention the unlisted skill" || bad "instructions"

# 2. initialized notification -> 202
code="$(post '{"jsonrpc":"2.0","method":"notifications/initialized"}' -o /dev/null -w '%{http_code}')"
[ "$code" = 202 ] && ok "notifications/initialized -> 202" || bad "initialized got $code"

# 3. skills/list
post '{"jsonrpc":"2.0","id":2,"method":"skills/list"}' >"$TMP/list.json"
[ "$(jget 'len(d["result"]["skills"])' <"$TMP/list.json")" = 2 ] && ok "skills/list returns 2 skills" || bad "skills/list count"
jget '[s["frontmatter"]["name"] for s in d["result"]["skills"]]' <"$TMP/list.json" | grep -q release-checklist \
  && bad "release-checklist must not be listed" || ok "release-checklist absent from skills/list"

# 4. skills/get on the unlisted skill, and on an unknown URI
post '{"jsonrpc":"2.0","id":3,"method":"skills/get","params":{"uri":"skill://release-checklist/SKILL.md"}}' >"$TMP/get.json"
[ "$(jget 'd["result"]["skill"]["frontmatter"]["name"]' <"$TMP/get.json")" = release-checklist ] \
  && ok "skills/get returns release-checklist" || bad "skills/get release-checklist"
post '{"jsonrpc":"2.0","id":4,"method":"skills/get","params":{"uri":"skill://nope/SKILL.md"}}' >"$TMP/unk.json"
[ "$(jget 'd["error"]["code"]' <"$TMP/unk.json")" = -32602 ] && ok "unknown URI -> -32602" || bad "unknown URI error"

# 5. resources/read for every file of every skill, digest recomputed with sha256
post '{"jsonrpc":"2.0","id":5,"method":"skills/get","params":{"uri":"skill://release-checklist/SKILL.md"}}' >"$TMP/rc.json"
python3 - "$TMP" <<'PY'
import json,sys
t=sys.argv[1]
entries=json.load(open(f"{t}/list.json"))["result"]["skills"]+[json.load(open(f"{t}/rc.json"))["result"]["skill"]]
with open(f"{t}/files.tsv","w") as o:
    for e in entries:
        for r in e["resources"]:
            o.write(f'{r["uri"]}\t{r["digest"]}\t{r["size"]}\n')
PY
n=0; mism=()
while IFS=$'\t' read -r uri digest size; do
  n=$((n+1))
  python3 - "$URL" "$uri" "$SESSION" "$TMP/file.bin" <<'PY'
import json,sys,urllib.request
url,uri,sess,out=sys.argv[1:5]
req=urllib.request.Request(url,data=json.dumps({"jsonrpc":"2.0","id":9,"method":"resources/read","params":{"uri":uri}}).encode(),
  headers={"Content-Type":"application/json","mcp-session-id":sess})
text=json.load(urllib.request.urlopen(req))["result"]["contents"][0]["text"]
open(out,"wb").write(text.encode("utf-8"))
PY
  got="sha256:$(sha "$TMP/file.bin")"; gsize="$(wc -c <"$TMP/file.bin" | tr -d ' ')"
  if [ "$got" = "$digest" ] && [ "$gsize" = "$size" ]; then ok "digest+size match  ${uri#skill://}"; else mism+=("${uri#skill://}"); echo "DIFF  ${uri#skill://}  manifest=${digest:0:19}… got=${got:0:19}…  size $size vs $gsize"; fi
done <"$TMP/files.tsv"

if [ "$MODE" = normal ]; then
  [ "${#mism[@]}" = 0 ] && ok "all $n files match the manifest" || bad "mismatches: ${mism[*]}"
else
  [ "${#mism[@]}" = 1 ] && [ "${mism[0]}" = "$TAMPER_FILE" ] \
    && ok "tamper detected on exactly $TAMPER_FILE" || bad "expected only $TAMPER_FILE to differ, got: ${mism[*]:-none}"
fi
rm -rf "$TMP"
exit $fail
