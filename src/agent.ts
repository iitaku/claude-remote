import Anthropic from "@anthropic-ai/sdk";
import { capturePane, sendKeys, sendText } from "./tmux";

const SYSTEM_PROMPT = `あなたはtmuxペイン上で動作するClaude Code TUIの操作エージェントです。

ユーザーから自然言語の指示を受け取り、現在のターミナル画面の状態を見て、
適切なキー操作またはテキスト入力を判断してください。

## 応答フォーマット

必ず以下のJSON形式で応答してください:

{
  "actions": [
    { "type": "key", "value": "y" },
    { "type": "key", "value": "Enter" }
  ],
  "explanation": "許可プロンプトに対して y を入力しました",
  "wait_ms": 1000
}

## actionのtype

- "key": 特殊キー送信 (Enter, Up, Down, Escape, Tab, Space, C-c 等)
- "text": テキスト入力 (tmux send-keys -l でリテラル送信)

## ターミナル状態の読み取り方

- Claude Codeの入力プロンプト（❯）→ テキスト入力が可能
- 選択式UI（> でハイライト）→ Up/Down + Enter で選択
- 権限確認プロンプト（Allow/Deny）→ 対応するキーを送信
- 確認ダイアログ（y/n）→ y または n を送信
- 実行中（出力スクロール中）→ 待機を推奨

## 制約

- 判断できない場合は actions を空にし、explanation で状況を説明
- 破壊的操作の可能性がある場合は explanation で警告
- 一度に送るキーは最小限にする`;

interface AgentAction {
  type: "key" | "text";
  value: string;
}

interface AgentResponse {
  actions: AgentAction[];
  explanation: string;
  wait_ms?: number;
}

const MAX_ACTIONS = 20;
const MAX_TEXT_LENGTH = 500;

/**
 * Process a user message through the AI agent.
 * Captures the current terminal state, sends it to Claude API,
 * and executes the resulting actions via tmux.
 */
export async function processAgentMessage(
  anthropicApiKey: string,
  target: string,
  userMessage: string
): Promise<string> {
  // 1. Capture current terminal state
  let screenContent: string;
  try {
    screenContent = capturePane(target);
  } catch (err) {
    return `❌ ターミナル画面を取得できませんでした: ${err instanceof Error ? err.message : err}`;
  }

  // 2. Call Claude API
  const client = new Anthropic({ apiKey: anthropicApiKey });

  let response: AgentResponse;
  try {
    const message = await client.messages.create({
      model: "claude-sonnet-4-5-20250929",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `## 現在のターミナル画面\n\n\`\`\`\n${screenContent}\n\`\`\`\n\n## ユーザーの指示\n\n${userMessage}`,
        },
      ],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      return "❌ AIエージェントから応答テキストを取得できませんでした";
    }

    // Extract JSON from response (handle markdown code blocks)
    const jsonText = extractJson(textBlock.text);
    response = JSON.parse(jsonText);
  } catch (err) {
    return `❌ AIエージェントの呼び出しに失敗しました: ${err instanceof Error ? err.message : err}`;
  }

  // 3. Validate response
  if (!response.actions || !Array.isArray(response.actions)) {
    return `🤔 ${response.explanation || "AIエージェントがアクションを返しませんでした"}`;
  }

  if (response.actions.length === 0) {
    return `🤔 ${response.explanation || "判断できませんでした"}`;
  }

  if (response.actions.length > MAX_ACTIONS) {
    return `❌ アクション数が上限(${MAX_ACTIONS})を超えています`;
  }

  // 4. Execute actions
  try {
    for (const action of response.actions) {
      if (action.type === "text") {
        if (action.value.length > MAX_TEXT_LENGTH) {
          return `❌ テキスト入力が上限(${MAX_TEXT_LENGTH}文字)を超えています`;
        }
        sendText(target, action.value);
      } else if (action.type === "key") {
        sendKeys(target, action.value);
      }
    }
  } catch (err) {
    return `❌ キー送信に失敗しました: ${err instanceof Error ? err.message : err}`;
  }

  // 5. Wait and capture result
  const waitMs = response.wait_ms ?? 1000;
  await sleep(Math.min(waitMs, 5000));

  let resultScreen: string;
  try {
    resultScreen = capturePane(target);
  } catch {
    // Non-critical: just return the explanation without screenshot
    return `✅ ${response.explanation}`;
  }

  const truncatedScreen =
    resultScreen.length > 1500
      ? resultScreen.slice(-1500)
      : resultScreen;

  return `✅ ${response.explanation}\n\`\`\`\n${truncatedScreen}\n\`\`\``;
}

function extractJson(text: string): string {
  // Try to extract JSON from markdown code block
  const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (codeBlockMatch) {
    return codeBlockMatch[1].trim();
  }
  // Try to find raw JSON object
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    return jsonMatch[0];
  }
  return text;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
