# matcha-agent-skill

[![ClawHub](https://img.shields.io/badge/ClawHub-matcha--agent-1f8f5f?style=flat-square)](https://clawhub.ai/powerss1/skills/matcha-agent)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE)

An AI-agent skill that lets your assistant drive **Matcha Search** — the privacy-first browser for Windows — through its local **Agent Bridge**. Every action runs visibly in your own Matcha window: you watch the agent work, approve sensitive steps, and can stop it at any time.

Works with any agent runtime that supports skills (Claude Code, Qoder, Codex, Cursor, …). The skill is just Markdown instructions plus a zero-dependency Node.js CLI.

## Requirements

- [Matcha Search](https://powerss1.github.io/matcha-search-releases/) installed on Windows
- [Node.js](https://nodejs.org/) 18+ on `PATH`
- In Matcha Search: **Settings → Privacy → AI agent control** enabled

## Install

Clone this repo into your skills directory:

```powershell
# Qoder / Claude Code (user level)
git clone https://github.com/Powerss1/matcha-agent-skill.git C:\Users\<you>\.qoder\skills\matcha-agent
```

Or copy the `matcha-agent/` folder anywhere your agent runtime loads skills from. The skill folder must contain `SKILL.md` and `scripts/matcha.mjs`.

Then start Matcha Search, enable **AI agent control**, and ask your assistant e.g. *"Open example.com in Matcha and summarize the page."*

## How it works

```
your agent ──► matcha.mjs (this repo) ──► 127.0.0.1 bridge ──► Matcha Search window
```

- The bridge listens only on loopback and is protected by a per-launch random token; the CLI reads the token from `%LOCALAPPDATA%\MatchaSearch\profile\agent.json` and never prints it.
- Actions highlight the target element in the page, and a strip above the page shows the last action.
- Sensitive actions (submit, pay, send, delete, upload, sign-in, password/card fields) pause for your in-browser approval. The agent cannot approve itself.
- Pressing **Stop agent** in Matcha ends the session; the agent must not reconnect until you ask again.

## Commands

```powershell
node scripts/matcha.mjs ping
node scripts/matcha.mjs tabs create --url https://example.com
node scripts/matcha.mjs snapshot
node scripts/matcha.mjs click --ref m3
node scripts/matcha.mjs fill --ref m5 --value "hello"
node scripts/matcha.mjs press --key Enter
node scripts/matcha.mjs screenshot --path C:\path\to\shot.png
node scripts/matcha.mjs stop
```

See [`matcha-agent/SKILL.md`](matcha-agent/SKILL.md) for the full workflow and error handling.

## License

Apache-2.0
