export interface Config {
  slackBotToken: string;
  slackAppToken: string;
  anthropicApiKey: string;
  tmuxDefaultTarget: string;
  bridgePort: number;
  aggregateWindowMs: number;
  slackUserId: string | undefined;
}

export function loadConfig(): Config {
  const slackBotToken = process.env.SLACK_BOT_TOKEN;
  const slackAppToken = process.env.SLACK_APP_TOKEN;
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

  if (!slackBotToken) throw new Error("SLACK_BOT_TOKEN is required");
  if (!slackAppToken) throw new Error("SLACK_APP_TOKEN is required");
  if (!anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is required");

  return {
    slackBotToken,
    slackAppToken,
    anthropicApiKey,
    tmuxDefaultTarget: process.env.TMUX_DEFAULT_TARGET ?? "main:0.0",
    bridgePort: parseInt(process.env.BRIDGE_PORT ?? "3939", 10),
    aggregateWindowMs: parseInt(process.env.AGGREGATE_WINDOW_MS ?? "5000", 10),
    slackUserId: process.env.SLACK_USER_ID,
  };
}
