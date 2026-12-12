# matcha-agent MCP server

An MCP (Model Context Protocol) stdio server that lets any MCP client drive your **visible** Matcha Search browser window through its local loopback agent bridge — the same bridge the `matcha-agent` skill uses, exposed as native MCP tools.

Actions are live-visible in your Matcha window, sensitive steps (submit/pay/sign-in) pause for your in-browser approval, and you can stop the agent at any time. Zero dependencies (Node 18+ standard library only).

## Requirements

- [Matcha Search](https://powerss1.github.io/matcha-search-releases/) 1.1.15+ for Windows 10/11, with **Privacy settings → AI agent control** enabled.

## Run

```bash
node mcp/matcha-mcp.mjs
```

Or register it with your MCP client:

```json
{
  "mcpServers": {
    "matcha": {
      "command": "node",
      "args": ["C:/path/to/matcha-agent-skill/mcp/matcha-mcp.mjs"]
    }
  }
}
```

Claude Code:

```bash
claude mcp add matcha -- node C:\path\to\matcha-agent-skill\mcp\matcha-mcp.mjs
```

## Tools

`matcha_ping`, `matcha_tabs_list/create/activate/close`, `matcha_goto`, `matcha_back`, `matcha_forward`, `matcha_reload`, `matcha_wait`, `matcha_snapshot`, `matcha_text`, `matcha_screenshot`, `matcha_click`, `matcha_fill`, `matcha_press`, `matcha_scroll`, `matcha_stop`.

Snapshot refs (`m0`, `m1`, ...) are valid only until the next snapshot. Never pass passwords, card numbers or one-time codes unless the user provided them for the task.

## Troubleshooting

- `bridge_error ... ECONNREFUSED` — fully quit Matcha Search and relaunch it with AI agent control enabled (a stale `agent.json` after an older build is the usual cause).
- `disabled` — agent control is off in Matcha settings.
- `approval_denied` — the user declined in Matcha; stop and report.
- `ref_stale` — take a new snapshot.

## License

Apache-2.0. See the repository root.
