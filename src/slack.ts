import { App } from "@slack/bolt";
import { Config } from "./config";
import { capturePane, sendKeys, sendText, listPanes } from "./tmux";
import { processAgentMessage } from "./agent";
import { HookServer } from "./hooks";

interface MessageEvent {
  subtype?: string;
  bot_id?: string;
  channel_type?: string;
  channel?: string;
  user?: string;
  text?: string;
}

interface SlackState {
  currentTarget: string;
}

const HELP_TEXT = `*claude-remote コマンド一覧*

| コマンド | 説明 |
|---------|------|
| \`!y\` | "y" + Enter を送信（権限確認への即応答） |
| \`!n\` | "n" + Enter を送信 |
| \`!key <keys>\` | 任意のキーシーケンス送信（例: \`!key Down Down Enter\`） |
| \`!ss\` | capture-pane結果をそのまま表示 |
| \`!switch <target>\` | アクティブペインを切り替え |
| \`!status\` | 全ペインの状態一覧 |
| \`!c\` | Ctrl+C送信 |
| \`!mute\` / \`!unmute\` | PostToolUse通知のミュート切替 |
| \`!help\` | このヘルプを表示 |

\`!\` なしのメッセージはAI操作エージェント経由で処理されます。`;

/**
 * Set up the Slack message handler for DM messages.
 */
export function setupSlackHandler(
  app: App,
  config: Config,
  hookServer: HookServer
): void {
  const state: SlackState = {
    currentTarget: config.tmuxDefaultTarget,
  };

  app.message(async ({ message, say }) => {
    // Only handle regular user messages in DMs
    const msg = message as MessageEvent;
    if (msg.subtype || msg.bot_id) return;
    if (msg.channel_type !== "im") return;

    // If SLACK_USER_ID is set, only respond to that user
    if (config.slackUserId && msg.user !== config.slackUserId) return;

    const text = (msg.text ?? "").trim();
    if (!text) return;

    // Route: ! commands bypass AI agent
    if (text.startsWith("!")) {
      await handleCommand(text, state, config, hookServer, say);
    } else {
      await handleAgentMessage(text, state, config, say);
    }
  });
}

async function handleCommand(
  text: string,
  state: SlackState,
  config: Config,
  hookServer: HookServer,
  say: (text: string) => Promise<unknown>
): Promise<void> {
  const parts = text.split(/\s+/);
  const cmd = parts[0].toLowerCase();

  try {
    switch (cmd) {
      case "!help":
        await say(HELP_TEXT);
        break;

      case "!y":
        sendKeys(state.currentTarget, "y");
        sendKeys(state.currentTarget, "Enter");
        await say(`✅ y + Enter を送信しました → \`${state.currentTarget}\``);
        break;

      case "!n":
        sendKeys(state.currentTarget, "n");
        sendKeys(state.currentTarget, "Enter");
        await say(`✅ n + Enter を送信しました → \`${state.currentTarget}\``);
        break;

      case "!c":
        sendKeys(state.currentTarget, "C-c");
        await say(`✅ Ctrl+C を送信しました → \`${state.currentTarget}\``);
        break;

      case "!key": {
        const keys = parts.slice(1);
        if (keys.length === 0) {
          await say("❌ キーを指定してください。例: `!key Down Down Enter`");
          break;
        }
        for (const key of keys) {
          sendKeys(state.currentTarget, key);
        }
        await say(
          `✅ キー送信: ${keys.join(" ")} → \`${state.currentTarget}\``
        );
        break;
      }

      case "!ss": {
        const screen = capturePane(state.currentTarget);
        const truncated =
          screen.length > 3000 ? screen.slice(-3000) : screen;
        await say(`\`\`\`\n${truncated}\n\`\`\``);
        break;
      }

      case "!switch": {
        const target = parts[1];
        if (!target) {
          await say(
            `❌ ターゲットを指定してください。例: \`!switch main:1.0\`\n現在: \`${state.currentTarget}\``
          );
          break;
        }
        state.currentTarget = target;
        await say(`🔀 アクティブペインを \`${target}\` に切り替えました`);
        break;
      }

      case "!status": {
        const panes = listPanes();
        if (panes.length === 0) {
          await say("❌ tmuxペインが見つかりません");
          break;
        }
        const lines = panes.map(
          (p) =>
            `${p.target === state.currentTarget ? "▶ " : "  "}` +
            `\`${p.target}\` — ${p.command}${p.active ? " (active)" : ""}`
        );
        await say(
          `*tmuxペイン一覧*\n現在のターゲット: \`${state.currentTarget}\`\n\n${lines.join("\n")}`
        );
        break;
      }

      case "!mute":
        (hookServer as any).setMuted(true);
        await say("🔇 PostToolUse通知をミュートしました");
        break;

      case "!unmute":
        (hookServer as any).setMuted(false);
        await say("🔊 PostToolUse通知のミュートを解除しました");
        break;

      default:
        await say(
          `❌ 不明なコマンド: \`${cmd}\`\n\`!help\` でコマンド一覧を表示`
        );
    }
  } catch (err) {
    await say(
      `❌ コマンド実行エラー: ${err instanceof Error ? err.message : err}`
    );
  }
}

async function handleAgentMessage(
  text: string,
  state: SlackState,
  config: Config,
  say: (text: string) => Promise<unknown>
): Promise<void> {
  await say(`⏳ 指示を処理中...`);

  try {
    const result = await processAgentMessage(
      config.anthropicApiKey,
      state.currentTarget,
      text
    );
    await say(result);
  } catch (err) {
    await say(
      `❌ エージェントエラー: ${err instanceof Error ? err.message : err}`
    );
  }
}
