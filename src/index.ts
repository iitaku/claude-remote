import { App } from "@slack/bolt";
import { loadConfig } from "./config";
import { createHookServer } from "./hooks";
import { setupSlackHandler } from "./slack";

async function main(): Promise<void> {
  const config = loadConfig();

  // Initialize Slack Bolt app (Socket Mode)
  const app = new App({
    token: config.slackBotToken,
    appToken: config.slackAppToken,
    socketMode: true,
  });

  // Resolve DM channel for posting notifications
  let dmChannel: string | undefined;

  async function postToSlack(text: string): Promise<void> {
    if (!dmChannel) {
      if (config.slackUserId) {
        // Open DM conversation with configured user
        try {
          const result = await app.client.conversations.open({
            users: config.slackUserId,
          });
          dmChannel = result.channel?.id;
        } catch (err) {
          console.error("Failed to open DM channel:", err);
          return;
        }
      } else {
        console.warn(
          "SLACK_USER_ID not set and no DM channel resolved. Skipping notification."
        );
        return;
      }
    }

    if (!dmChannel) return;

    try {
      await app.client.chat.postMessage({
        channel: dmChannel,
        text,
      });
    } catch (err) {
      console.error("Failed to post to Slack:", err);
    }
  }

  // Create Hook HTTP server
  const hookServer = createHookServer(config, postToSlack);

  // Set up Slack DM message handler
  setupSlackHandler(app, config, hookServer);

  // Also capture DM channel from incoming messages (fallback when SLACK_USER_ID is not set)
  app.message(async ({ message }) => {
    if (!dmChannel && message.channel_type === "im") {
      dmChannel = message.channel;
      console.log(`DM channel resolved: ${dmChannel}`);
    }
  });

  // Start Hook HTTP server
  hookServer.listen(config.bridgePort, () => {
    console.log(`Hook server listening on port ${config.bridgePort}`);
  });

  // Start Slack app
  await app.start();
  console.log("Slack bot started (Socket Mode)");
  console.log(`Target tmux pane: ${config.tmuxDefaultTarget}`);

  if (config.slackUserId) {
    console.log(`Notification target user: ${config.slackUserId}`);
    // Pre-resolve DM channel
    postToSlack("🟢 claude-remote が起動しました").catch(() => {});
  } else {
    console.log(
      "SLACK_USER_ID not set — DM channel will be resolved on first incoming message"
    );
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
