#!/usr/bin/env node
/*
 * Demo MCP server that publishes skills (Skills over MCP, SEP-2640).
 * Node.js, no dependencies. Streamable HTTP, POST /mcp, JSON-RPC 2.0, 127.0.0.1 only.
 *
 *   node server.js [--port 3000] [--sse] [--tamper <skill>/<file> [--tamper-same-size]] [--duplicate-name]
 *
 * --tamper: the manifest keeps the digest of the ORIGINAL file, but resources/read
 * serves a modified copy. Use it to see verification fail.
 */
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = path.join(__dirname, "skills");
const EXTRA = path.join(__dirname, "skills-extra"); // only loaded with --duplicate-name
const SKILLS_EXT = "io.modelcontextprotocol/skills";
const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18"];
const UNLISTED = new Set(["patient-privacy"]); // served by skills/get, absent from skills/list
const TAMPER_LINE = Buffer.from("\nTAMPERED: this line was not in the published file.\n");
const CACHE = { ttlMs: 300000, cacheScope: "public" };

const log = (...a) => console.error(...a);

function parseArgs(argv) {
  const o = { port: 3000, sse: false, tamper: null, sameSize: false, duplicate: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--port") o.port = Number(argv[++i]);
    else if (a === "--sse") o.sse = true;
    else if (a === "--tamper") o.tamper = argv[++i];
    else if (a === "--tamper-same-size") o.sameSize = true;
    else if (a === "--duplicate-name") o.duplicate = true;
    else if (a === "-h" || a === "--help") {
      console.log(fs.readFileSync(__filename, "utf8").split("*/")[0].replace(/^[/ *]+/gm, ""));
      process.exit(0);
    } else { console.error(`unknown option: ${a}`); process.exit(2); }
  }
  return o;
}

// Minimal frontmatter reader (flat `key: value` lines only).
function parseFrontmatter(raw) {
  const text = raw.toString("utf8");
  if (!text.startsWith("---\n")) throw new Error("SKILL.md must start with frontmatter");
  const block = text.slice(4).split("\n---\n")[0];
  const out = {};
  for (const line of block.split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]).sort();
}

class Catalog {
  constructor(opts) {
    this.opts = opts;
    this.skills = new Map(); // skill path -> entry
    this.served = new Map(); // uri -> Buffer actually served by resources/read
    this.mime = new Map();
    for (const d of fs.readdirSync(ROOT, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
      this.load(path.join(ROOT, d), d);
    }
    if (opts.duplicate) this.load(path.join(EXTRA, "legacy", "appointment-management"), "legacy/appointment-management");
    if (opts.tamper && ![...this.served.keys()].some((u) => u === `skill://${opts.tamper}`)) {
      console.error(`--tamper: no such file: ${opts.tamper}`);
      process.exit(2);
    }
  }

  load(dir, skillPath) {
    const name = skillPath.split("/").pop();
    const resources = [];
    for (const f of walk(dir)) {
      const rel = path.relative(dir, f).split(path.sep).join("/");
      const uri = `skill://${skillPath}/${rel}`;
      const raw = fs.readFileSync(f);
      resources.push({ uri, digest: "sha256:" + crypto.createHash("sha256").update(raw).digest("hex"), size: raw.length });
      let served = raw;
      if (this.opts.tamper === `${skillPath}/${rel}`) {
        served = this.opts.sameSize
          ? Buffer.concat([raw.subarray(0, raw.length - TAMPER_LINE.length), TAMPER_LINE])
          : Buffer.concat([raw, TAMPER_LINE]);
        log(`[tamper] ${uri}: manifest keeps original digest, reads serve modified bytes`);
      }
      this.served.set(uri, served);
      this.mime.set(uri, rel.endsWith(".md") ? "text/markdown" : "text/plain");
    }
    const frontmatter = parseFrontmatter(fs.readFileSync(path.join(dir, "SKILL.md")));
    if (frontmatter.name !== name) throw new Error(`${skillPath}: frontmatter name must equal the last path segment`);
    this.skills.set(skillPath, { uri: `skill://${skillPath}/SKILL.md`, frontmatter, resources });
  }

  listed() { return [...this.skills].filter(([k]) => !UNLISTED.has(k)).map(([, v]) => v); }
  byUri(uri) { return [...this.skills.values()].find((s) => s.uri === uri); }
}

const instructions = () =>
  "Skills for staff and agents working with a fictional healthcare platform. Listed skills: " +
  "appointment-management, claim-denial-follow-up. Before any task that touches patient data, read " +
  "the skill that is not listed: skill://patient-privacy/SKILL.md (fetch it with skills/get).";

const err = (code, message) => ({ error: { code, message } });

function handle(catalog, method, params) {
  switch (method) {
    case "initialize": {
      const asked = params.protocolVersion;
      return { result: {
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
        capabilities: { resources: {}, extensions: { [SKILLS_EXT]: {} } },
        serverInfo: { name: "healthcare-platform-skills", version: "0.1.0" },
        instructions: instructions(),
      } };
    }
    case "ping": return { result: {} };
    case "resources/list":
      return { result: { resources: catalog.listed().map((s) => ({
        uri: s.uri, name: s.frontmatter.name, description: s.frontmatter.description, mimeType: "text/markdown" })) } };
    case "resources/templates/list": return { result: { resourceTemplates: [] } };
    case "resources/read": {
      const uri = params.uri;
      if (!catalog.served.has(uri)) return err(-32602, `Resource not found: ${uri}`);
      return { result: { contents: [{ uri, mimeType: catalog.mime.get(uri), text: catalog.served.get(uri).toString("utf8") }], ...CACHE } };
    }
    case "skills/list": return { result: { resultType: "complete", skills: catalog.listed(), ...CACHE } };
    case "skills/get": {
      const skill = catalog.byUri(params.uri);
      if (!skill) return err(-32602, `No skill is served at ${params.uri}`);
      return { result: { resultType: "complete", skill, ...CACHE } };
    }
    default: return err(-32601, `Method not found: ${method}`);
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const catalog = new Catalog(opts);

  const server = http.createServer((req, res) => {
    const send = (status, body = "", type = "application/json", extra = {}) => {
      res.writeHead(status, { "Content-Type": type, "Content-Length": Buffer.byteLength(body), ...extra });
      res.end(body);
    };
    if (req.method === "GET") return send(405, "", "application/json", { Allow: "POST" });
    if (req.method === "DELETE") return send(200);
    if (req.method !== "POST" || req.url.split("?")[0] !== "/mcp") return send(404);

    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      let msg;
      try { msg = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
      catch { return send(400, JSON.stringify({ jsonrpc: "2.0", id: null, ...err(-32700, "Parse error") })); }
      if (Array.isArray(msg)) return send(400, JSON.stringify({ jsonrpc: "2.0", id: null, ...err(-32600, "Batches not supported") }));
      const { method } = msg;
      const params = msg.params || {};
      const meta = params._meta || {};
      log(`[mcp] ${method} id=${msg.id ?? "None"} uri=${params.uri ?? "-"} ` +
          `protocol=${meta["io.modelcontextprotocol/protocolVersion"] ?? params.protocolVersion ?? "-"} ` +
          `session=${req.headers["mcp-session-id"] ?? "-"}`);
      if (!("id" in msg)) return send(202); // notification
      const out = { jsonrpc: "2.0", id: msg.id, ...handle(catalog, method, params) };
      const payload = JSON.stringify(out);
      const extra = method === "initialize" && out.result ? { "mcp-session-id": crypto.randomUUID().replaceAll("-", "") } : {};
      if (opts.sse) send(200, `event: message\ndata: ${payload}\n\n`, "text/event-stream", extra);
      else send(200, payload, "application/json", extra);
    });
  });

  server.listen(opts.port, "127.0.0.1", () => {
    log(`healthcare-platform-skills listening on http://127.0.0.1:${opts.port}/mcp ` +
        `(${opts.sse ? "SSE" : "JSON"}, tamper=${opts.tamper || "off"})`);
    for (const [k, s] of catalog.skills) log(`  skill ${k}: ${s.resources.length} file(s)${UNLISTED.has(k) ? " [unlisted]" : ""}`);
  });
}

main();
