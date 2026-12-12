# matcha-agent

[![GitHub release](https://img.shields.io/github/v/release/Powerss1/matcha-agent-skill?color=1f8f5f&style=flat-square)](https://github.com/Powerss1/matcha-agent-skill/releases)
[![ClawHub](https://img.shields.io/badge/ClawHub-matcha--agent-1f8f5f?style=flat-square)](https://clawhub.ai/powerss1/skills/matcha-agent)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Node%2018%2B-lightgrey?style=flat-square)](#requirements)

An AI-agent skill that lets your assistant drive [**Matcha Search**](https://powerss1.github.io/matcha-search-releases/) — the privacy-first Windows browser — through its local **Agent Bridge**. Every action runs **visibly in your own Matcha window**: you watch the agent work, approve sensitive steps in the browser, and stop it at any time. No headless browser, no cloud relay, no remote control.

![Live demo: the agent fills the greeting form, pauses for in-browser approval, and the greeting appears](docs/demo-agent.gif)

![Agent driving Matcha Search with the live banner](docs/demo-banner-window.png)

Works with any agent runtime that supports skills — **Claude Code, Qoder, Codex, Cursor, OpenClaw, Hermes** and more. The skill is just Markdown instructions plus a zero-dependency Node.js CLI: no `npm install`, nothing to build.

## Quick start

1. Install [Matcha Search](https://powerss1.github.io/matcha-search-releases/) on Windows (installer, portable ZIP, or `winget install --id Powerss1.MatchaSearch -e` once the winget manifest lands).
2. In Matcha Search: **Settings → Privacy → AI agent control** → on. The bridge listens on `127.0.0.1` only, with a fresh random token per launch.
3. Install the skill (pick one):
   - **ClawHub:** `clawhub skill install matcha-agent` — see [clawhub.ai/powerss1/skills/matcha-agent](https://clawhub.ai/powerss1/skills/matcha-agent)
   - **GitHub release:** download `matcha-agent-v1.0.1.zip` from [Releases](https://github.com/Powerss1/matcha-agent-skill/releases) and unpack `SKILL.md` + `scripts/matcha.mjs` into your skills folder.
   - **Clone:** `git clone https://github.com/Powerss1/matcha-agent-skill.git`
4. Ask your assistant: *"Open example.com in Matcha and summarize the page."*

![Matcha Search site opened by the agent](docs/demo-matcha-site.png)

## Requirements

- [Matcha Search](https://powerss1.github.io/matcha-search-releases/) 1.1.15+ on Windows (the bridge ships with the browser)
- [Node.js](https://nodejs.org/) 18+ on `PATH`
- **Settings → Privacy → AI agent control** enabled in Matcha Search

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

- The bridge listens **only on loopback** (`127.0.0.1`) and is protected by a per-launch random token; the CLI reads the token from `%LOCALAPPDATA%\MatchaSearch\profile\agent.json` and **never prints it**.
- Actions highlight the target element in the page, and a strip above the page shows the last action.
- Sensitive actions (submit, pay, send, delete, upload, sign-in, password/card fields) **pause for your in-browser approval** — the agent cannot approve itself. `press Enter` always asks.
- Pressing **Stop agent** in Matcha ends the session; the agent must not reconnect until you ask again.
- Cloud agents cannot use this bridge (there is no `127.0.0.1` in the cloud) — by design. It is for local, visible, user-supervised browsing only.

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

## Troubleshooting

| Symptom | Fix |
|---|---|
| `ECONNREFUSED 127.0.0.1:<port>` | Matcha is closed, agent control is off, **or the discovery file is stale**. Fully quit Matcha Search, relaunch it **while AI agent control is enabled**, then retry `ping`. A stale `agent.json` (old pid/port) is the usual cause after an older build was running. |
| `disabled` | Enable **Settings → Privacy → AI agent control** in Matcha, then retry. |
| `unauthorized` | Discovery file is stale — restart Matcha Search and retry once. |
| `busy` | Another bridge command is running; wait and retry. |
| `approval_denied` | You declined in Matcha — the agent stops by design. |
| `ref_stale` | Take a fresh `snapshot` before acting. |

## Security model

- Loopback only — the listener binds `127.0.0.1`, never exposed to the network.
- Per-launch random token, constant-time compared; CLI never prints it.
- Sensitive actions require **in-browser** approval; there is no bridge command to self-approve.
- Stop anytime from the in-window **Stop agent** button; the agent must not auto-reconnect.
- The CLI is zero-dependency Node — read [`scripts/matcha.mjs`](matcha-agent/scripts/matcha.mjs) yourself before installing.

## Related

- **Matcha Search** — [site](https://powerss1.github.io/matcha-search-releases/) · [releases](https://github.com/Powerss1/matcha-search-releases/releases) · privacy-first Windows browser that hosts the bridge
- **ClawHub skill page** — [clawhub.ai/powerss1/skills/matcha-agent](https://clawhub.ai/powerss1/skills/matcha-agent)

## License

Apache-2.0
