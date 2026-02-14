/**
 * Hook payload data types based on Claude Code hook events.
 */

export interface HookPayload {
  hook_type: "Notification" | "Stop" | "PostToolUse" | string;
  project: string;
  data: unknown;
}

interface NotificationData {
  message?: string;
}

interface StopData {
  stop_hook_active?: boolean;
  transcript?: Array<{
    role: string;
    content: string | Array<{ type: string; text?: string }>;
  }>;
}

interface PostToolUseData {
  tool_name?: string;
  tool_input?: {
    command?: string;
    file_path?: string;
    old_string?: string;
    new_string?: string;
    content?: string;
    description?: string;
  };
  tool_result?: {
    exit_code?: number;
    stdout?: string;
    stderr?: string;
  };
}

/**
 * Format a Notification hook event for Slack.
 */
export function formatNotification(payload: HookPayload): string {
  const data = payload.data as NotificationData;
  const message = data?.message ?? "(入力待ち)";
  return `💬 [${payload.project}] 許可が必要です\n> ${truncate(message, 500)}`;
}

/**
 * Format a Stop hook event for Slack.
 */
export function formatStop(payload: HookPayload): string {
  const data = payload.data as StopData;
  const transcript = data?.transcript;
  let summary = "(応答内容を取得できませんでした)";

  if (Array.isArray(transcript) && transcript.length > 0) {
    const lastAssistant = [...transcript]
      .reverse()
      .find((t) => t.role === "assistant");
    if (lastAssistant) {
      if (typeof lastAssistant.content === "string") {
        summary = lastAssistant.content;
      } else if (Array.isArray(lastAssistant.content)) {
        const textBlock = lastAssistant.content.find(
          (b) => b.type === "text" && b.text
        );
        if (textBlock?.text) {
          summary = textBlock.text;
        }
      }
    }
  }

  return `✅ [${payload.project}] タスク完了\n> ${truncate(summary, 1000)}`;
}

/**
 * Format a single PostToolUse event. Returns null if the tool should be ignored.
 */
export function formatPostToolUse(payload: HookPayload): string | null {
  const data = payload.data as PostToolUseData;
  const toolName = data?.tool_name;

  if (!toolName) return null;

  if (toolName === "Edit" || toolName === "Write") {
    const filePath = data.tool_input?.file_path ?? "(unknown file)";
    const shortPath = shortenPath(filePath);
    return `📝 [${payload.project}] ファイル編集: ${shortPath}`;
  }

  if (toolName === "Bash") {
    const command = data.tool_input?.command ?? "(unknown command)";
    const exitCode = data.tool_result?.exit_code;
    const exitStr = exitCode !== undefined ? ` → exit ${exitCode}` : "";
    return `🔨 [${payload.project}] コマンド実行: ${truncate(command, 200)}${exitStr}`;
  }

  // Other tools are not notified
  return null;
}

/**
 * Format aggregated PostToolUse events.
 */
export function formatAggregatedToolUse(
  project: string,
  messages: string[]
): string {
  if (messages.length === 1) return messages[0];

  const edits = messages.filter((m) => m.startsWith("📝"));
  const commands = messages.filter((m) => m.startsWith("🔨"));

  const parts: string[] = [];

  if (edits.length > 0) {
    if (edits.length === 1) {
      parts.push(edits[0]);
    } else {
      const files = edits.map((e) => {
        const match = e.match(/ファイル編集: (.+)$/);
        return match ? `  • ${match[1]}` : "";
      });
      parts.push(`📝 [${project}] ${edits.length}ファイル編集:\n${files.join("\n")}`);
    }
  }

  if (commands.length > 0) {
    parts.push(...commands);
  }

  return parts.join("\n");
}

function truncate(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen) + "...";
}

function shortenPath(filePath: string): string {
  const parts = filePath.split("/");
  if (parts.length <= 3) return filePath;
  return ".../" + parts.slice(-3).join("/");
}
