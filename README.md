# claude-remote

Bridge system that connects Claude Code (running in tmux) to Slack DM, enabling real-time monitoring and remote control from your phone.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Desktop                                            │
│                                                     │
│  ┌─────────────┐  Hook fires  ┌──────────────────┐  │
│  │ Claude Code  │────────────►│ notify.sh        │  │
│  │ (in tmux)    │             │ (curl → Bridge)  │  │
│  └──────▲──────┘             └────────┬─────────┘  │
│         │                              │            │
│    tmux send-keys               HTTP POST (async)   │
│         │                              │            │
│  ┌──────┴──────────────────────────────▼─────────┐  │
│  │              Bridge Server                     │  │
│  │  ┌──────────┐  ┌───────────┐  ┌────────────┐  │  │
│  │  │ Hook Recv │  │ AI Agent  │  │ Slack Bot  │  │  │
│  │  │ (HTTP)    │  │(Claude API)│  │(Socket Mode)│  │  │
│  │  └──────────┘  └───────────┘  └────────────┘  │  │
│  └────────────────────────────────────────────────┘  │
└──────────────────────┬───────────────────────────────┘
                       │ Socket Mode
                       ▼
                    Slack DM ◄──► Phone / Laptop
```

**Terminal → Slack (notifications):** Claude Code Hook → notify.sh → Bridge Server → Slack DM

**Slack → Terminal (control):** Slack DM → Bridge Server → AI Agent → tmux send-keys

## Features

- **Real-time notifications** — Permission prompts, task completions, file edits, and command results are forwarded to Slack DM
- **Natural language control** — Send instructions in plain language; an AI agent interprets the terminal state and translates them into key sequences
- **Direct commands** — `!` prefixed commands bypass the AI agent for reliable, immediate tmux control
- **Non-invasive** — All hooks run in the background and exit immediately. Claude Code's TUI is never blocked
- **Fail-safe** — If the bridge server is down, hooks silently fail. Claude Code continues working normally
- **Noise control** — Aggregate rapid PostToolUse notifications and mute them when needed

## Prerequisites

- Node.js 18+
- tmux
- A Slack App with Socket Mode enabled

### Slack App Setup

1. Create a new Slack App at [api.slack.com](https://api.slack.com/apps)
2. Enable **Socket Mode** and generate an App-Level Token with `connections:write` scope
3. Add the following **Bot Token Scopes**: `chat:write`, `im:history`, `im:write`
4. Subscribe to the **Event**: `message.im`
5. Install the app to your workspace

## Installation

```bash
git clone <repo-url> && cd claude-remote
npm install
npm run build
```

## Configuration

### Environment Variables

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `SLACK_BOT_TOKEN` | Yes | Bot User OAuth Token (`xoxb-...`) | — |
| `SLACK_APP_TOKEN` | Yes | App-Level Token (`xapp-...`) | — |
| `ANTHROPIC_API_KEY` | Yes | Claude API key for the AI agent | — |
| `TMUX_DEFAULT_TARGET` | No | Default tmux pane target | `main:0.0` |
| `BRIDGE_PORT` | No | HTTP port for hook notifications | `3939` |
| `AGGREGATE_WINDOW_MS` | No | PostToolUse aggregation window (ms) | `5000` |
| `SLACK_USER_ID` | No | Restrict to a specific Slack user | — |

### Claude Code Hooks

Add the following to `~/.claude/settings.json`:

```json
{
  "hooks": {
    "Notification": [
      {
        "matcher": "",
        "hooks": [{
          "type": "command",
          "command": "CLAUDE_HOOK_EVENT=Notification ~/.claude/hooks/notify.sh"
        }]
      }
    ],
    "Stop": [
      {
        "matcher": "",
        "hooks": [{
          "type": "command",
          "command": "CLAUDE_HOOK_EVENT=Stop ~/.claude/hooks/notify.sh"
        }]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write|Bash",
        "hooks": [{
          "type": "command",
          "command": "CLAUDE_HOOK_EVENT=PostToolUse ~/.claude/hooks/notify.sh"
        }]
      }
    ]
  }
}
```

Copy the hook script:

```bash
mkdir -p ~/.claude/hooks
cp hooks/notify.sh ~/.claude/hooks/notify.sh
chmod +x ~/.claude/hooks/notify.sh
```

## Usage

```bash
# Start the bridge server
npm start
```

### Notification Types

| Icon | Event | Description |
|------|-------|-------------|
| :speech_balloon: | Notification | Permission prompt or input required |
| :white_check_mark: | Stop | Task completed — includes response summary |
| :pencil: | PostToolUse | File edited (Edit/Write) |
| :hammer: | PostToolUse | Command executed (Bash) |

### Slack DM Commands

Messages prefixed with `!` are executed directly, bypassing the AI agent:

| Command | Description |
|---------|-------------|
| `!y` | Send `y` + Enter (quick permission approval) |
| `!n` | Send `n` + Enter |
| `!c` | Send Ctrl+C |
| `!key <keys>` | Send key sequence (e.g. `!key Down Down Enter`) |
| `!ss` | Screenshot — capture current pane contents |
| `!switch <target>` | Switch active tmux pane (e.g. `!switch main:1.0`) |
| `!status` | List all tmux panes |
| `!mute` / `!unmute` | Toggle PostToolUse notification muting |
| `!help` | Show command list |

### Natural Language Control

Any message without the `!` prefix is processed by the AI agent:

```
You:  "approve it"
Bot:  ✅ Approved (sent Enter on Allow once)

You:  "run the tests"
Bot:  ⏳ Sending instruction...

You:  "pick the second option"
Bot:  ✅ Selected option 2 (sent Down + Enter)
```

## Project Structure

```
claude-remote/
├── src/
│   ├── index.ts        # Entry point: Slack Bot + HTTP server
│   ├── slack.ts        # Slack DM handler and command routing
│   ├── hooks.ts        # Hook HTTP receiver, aggregation buffer
│   ├── agent.ts        # AI agent (Claude API + tmux actions)
│   ├── tmux.ts         # tmux send-keys / capture-pane wrapper
│   ├── formatter.ts    # Notification message formatting
│   └── config.ts       # Configuration and env vars
├── hooks/
│   └── notify.sh       # Claude Code hook script
├── package.json
└── tsconfig.json
```

## Limitations

- **Simple input only** — tmux send-keys is used for input, so complex multi-line text or special characters may not work reliably. Best suited for short instructions and approvals from a phone.
- **AI agent accuracy** — The agent interprets terminal state from `capture-pane` text output, which may occasionally be misread. Use `!` commands as a fallback.
- **API cost** — Every non-`!` Slack message triggers a Claude API call. Uses Sonnet to keep costs low.
- **Notification noise** — Heavy editing sessions can produce many notifications. Use `!mute` to silence PostToolUse events and rely on Stop notifications only.

## License

MIT
