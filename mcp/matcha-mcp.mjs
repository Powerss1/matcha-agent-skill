#!/usr/bin/env node
// Matcha Agent MCP server (stdio, JSON-RPC 2.0).
// Zero dependencies: implements the MCP lifecycle by hand over NDJSON on stdio.
// Wraps the Matcha Search local agent bridge (127.0.0.1) for any MCP client
// (Claude Code, Cursor, Qoder, Codex desktop, ...). Every action lands in the
// user's *visible* Matcha window; sensitive steps pause for in-browser approval.

import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { connect } from "node:net";
import { spawn } from "node:child_process";

const SERVER_NAME = "matcha-agent-mcp";
const SERVER_VERSION = "1.0.0";
const PROTOCOL_VERSION = "2024-11-05";
const BRIDGE_PROTOCOL = 1;

const METHOD_TOOLS = {
  ping: "matcha_ping",
  "tabs.list": "matcha_tabs_list",
  "tabs.create": "matcha_tabs_create",
  "tabs.activate": "matcha_tabs_activate",
  "tabs.close": "matcha_tabs_close",
  goto: "matcha_goto",
  back: "matcha_back",
  forward: "matcha_forward",
  reload: "matcha_reload",
  wait_for: "matcha_wait",
  snapshot: "matcha_snapshot",
  get_text: "matcha_text",
  screenshot: "matcha_screenshot",
  click: "matcha_click",
  fill: "matcha_fill",
  press: "matcha_press",
  scroll: "matcha_scroll",
  stop: "matcha_stop",
};

const TOOLS = [
  { name: "matcha_ping", description: "Check the Matcha agent bridge: connection, protocol version, tab count.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_tabs_list", description: "List Matcha tabs with bridge ids and the active tab.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_tabs_create", description: "Open a new agent tab in Matcha, optionally at a URL.", inputSchema: { type: "object", properties: { url: { type: "string" } } } },
  { name: "matcha_tabs_activate", description: "Focus a Matcha tab by bridge id.", inputSchema: { type: "object", required: ["tabId"], properties: { tabId: { type: "string" } } } },
  { name: "matcha_tabs_close", description: "Close a Matcha tab by bridge id.", inputSchema: { type: "object", required: ["tabId"], properties: { tabId: { type: "string" } } } },
  { name: "matcha_goto", description: "Navigate the agent tab to a URL (http/https only).", inputSchema: { type: "object", required: ["url"], properties: { url: { type: "string" } } } },
  { name: "matcha_back", description: "Go back in the agent tab history.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_forward", description: "Go forward in the agent tab history.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_reload", description: "Reload the agent tab.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_wait", description: "Wait until the agent tab finishes loading.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_snapshot", description: "Page snapshot: title, URL, visible text and interactive element refs (m0, m1, ...). Refs are valid only until the next snapshot.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_text", description: "Extract readable text from the agent tab page.", inputSchema: { type: "object", properties: {} } },
  { name: "matcha_screenshot", description: "Save a PNG screenshot of the agent tab. Returns the saved path.", inputSchema: { type: "object", properties: { path: { type: "string" } } } },
  { name: "matcha_click", description: "Click a snapshot ref. The element is highlighted in the visible window first; sensitive targets may require the user's in-browser approval.", inputSchema: { type: "object", required: ["ref"], properties: { ref: { type: "string" } } } },
  { name: "matcha_fill", description: "Fill an input/textarea by snapshot ref. Never pass passwords, card numbers or one-time codes unless the user gave them for this task.", inputSchema: { type: "object", required: ["ref", "value"], properties: { ref: { type: "string" }, value: { type: "string" } } } },
  { name: "matcha_press", description: "Press a key on the focused element. Always requires the user's approval in Matcha.", inputSchema: { type: "object", required: ["key"], properties: { key: { type: "string" } } } },
  { name: "matcha_scroll", description: "Scroll the agent tab page.", inputSchema: { type: "object", properties: { direction: { type: "string", enum: ["up", "down"] }, amount: { type: "number" } } } },
  { name: "matcha_stop", description: "End the agent session in Matcha and hide the activity banner. Do not reconnect until the user asks again.", inputSchema: { type: "object", properties: {} } },
];

const TOOL_TO_METHOD = Object.fromEntries(Object.entries(METHOD_TOOLS).map(([m, t]) => [t, m]));

function discoveryPath() {
  const local = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
  return join(local, "MatchaSearch", "profile", "agent.json");
}

function readDiscovery() {
  const path = discoveryPath();
  if (!existsSync(path)) return null;
  try {
    const data = JSON.parse(readFileSync(path, "utf8"));
    if (data && Number.isInteger(data.port) && typeof data.token === "string" && data.token) {
      if (data.protocolVersion && data.protocolVersion !== BRIDGE_PROTOCOL) return null;
      return data;
    }
  } catch { return null; }
  return null;
}

function candidateExes() {
  const c = [];
  if (process.env.MATCHA_EXE) c.push(process.env.MATCHA_EXE);
  const local = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
  c.push(join(local, "Programs", "Matcha Search", "MatchaSearch.exe"));
  c.push(join(homedir(), "Documents", "Matcha-Search", "src", "MatchaSearch.App", "bin", "Release", "net9.0-windows", "MatchaSearch.exe"));
  return c;
}

function tryLaunch() {
  for (const exe of candidateExes()) {
    if (existsSync(exe)) {
      try {
        const child = spawn(exe, [], { detached: true, stdio: "ignore", windowsHide: false });
        child.unref();
        return true;
      } catch { return false; }
    }
  }
  return false;
}

async function waitForDiscovery(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = readDiscovery();
    if (found) return found;
    await new Promise((r) => setTimeout(r, 350));
  }
  return null;
}

let cachedDiscovery = null;

async function ensureBridge() {
  let discovery = readDiscovery();
  if (!discovery) {
    if (!tryLaunch()) {
      throw new Error("Matcha Search was not found. Install Matcha Search (https://powerss1.github.io/matcha-search-releases/) or set MATCHA_EXE to its executable path.");
    }
    discovery = await waitForDiscovery();
    if (!discovery) {
      throw new Error("Matcha Search started, but its agent bridge did not appear. Enable AI agent control in Matcha Privacy settings, then retry.");
    }
  }
  cachedDiscovery = discovery;
  return discovery;
}

function callBridge(discovery, method, params = {}) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: "127.0.0.1", port: discovery.port });
    let buffer = "";
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      fn(value);
    };
    socket.setEncoding("utf8");
    socket.on("error", (err) => finish(reject, err));
    socket.setTimeout(120000, () => finish(reject, new Error("bridge timeout")));
    socket.on("connect", () => {
      socket.write(`${JSON.stringify({ token: discovery.token, method, ...params })}\n`);
    });
    socket.on("data", (chunk) => {
      buffer += chunk;
      const newline = buffer.indexOf("\n");
      if (newline < 0) return;
      const line = buffer.slice(0, newline).trim();
      if (!line) return;
      try { finish(resolve, JSON.parse(line)); }
      catch (err) { finish(reject, err); }
    });
  });
}

async function callTool(name, args) {
  const method = TOOL_TO_METHOD[name];
  if (!method) throw new Error(`Unknown tool: ${name}`);
  const params = {};
  if (args && typeof args === "object") {
    if (args.url !== undefined) params.url = args.url;
    if (args.tabId !== undefined) params.tabId = args.tabId;
    if (args.ref !== undefined) params.ref = args.ref;
    if (args.value !== undefined) params.value = args.value;
    if (args.key !== undefined) params.key = args.key;
    if (args.path !== undefined) params.path = args.path;
    if (args.direction !== undefined) params.direction = args.direction;
    if (args.amount !== undefined) params.amount = args.amount;
  }
  const discovery = await ensureBridge();
  let response;
  try {
    response = await callBridge(discovery, method, params);
  } catch (err) {
    throw new Error(`bridge_error: could not talk to the Matcha agent bridge (${err.message}). If the error is ECONNREFUSED, fully quit Matcha Search and relaunch it with AI agent control enabled.`);
  }
  if (!response || response.ok !== true) {
    const code = response?.error || "bridge_error";
    const msg = response?.message || "The bridge returned an error.";
    throw new Error(`${code}: ${msg}`);
  }
  return response.result;
}

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function reply(id, result) { send({ jsonrpc: "2.0", id, result }); }
function replyError(id, code, message) { send({ jsonrpc: "2.0", id, error: { code, message } }); }

async function handle(msg) {
  const { id, method, params } = msg;
  const isNotification = id === undefined;
  try {
    switch (method) {
      case "initialize": {
        reply(id, {
          protocolVersion: params?.protocolVersion || PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        });
        return;
      }
      case "notifications/initialized":
      case "notifications/cancelled":
        return;
      case "ping":
        reply(id, {});
        return;
      case "tools/list":
        reply(id, { tools: TOOLS });
        return;
      case "tools/call": {
        const name = params?.name;
        const args = params?.arguments || {};
        if (!name || !TOOL_TO_METHOD[name]) {
          replyError(id, -32602, `Unknown tool: ${name}`);
          return;
        }
        try {
          const result = await callTool(name, args);
          reply(id, {
            content: [{ type: "text", text: JSON.stringify(result ?? { ok: true }, null, 2) }],
          });
        } catch (err) {
          reply(id, {
            content: [{ type: "text", text: String(err.message || err) }],
            isError: true,
          });
        }
        return;
      }
      default:
        if (!isNotification) replyError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    if (!isNotification) replyError(id, -32603, String(err.message || err));
  }
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let idx;
  while ((idx = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); }
    catch { continue; }
    handle(msg).catch(() => {});
  }
});
process.stdin.on("end", () => process.exit(0));
