import http from "http";
import { Config } from "./config";
import {
  HookPayload,
  formatNotification,
  formatStop,
  formatPostToolUse,
  formatAggregatedToolUse,
} from "./formatter";

type SlackPostFn = (text: string) => Promise<void>;

interface AggregateBuffer {
  project: string;
  messages: string[];
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Create the HTTP server that receives hook notifications from notify.sh
 * and posts formatted messages to Slack.
 */
export function createHookServer(
  config: Config,
  postToSlack: SlackPostFn
): http.Server {
  let muted = false;
  const aggregateBuffers = new Map<string, AggregateBuffer>();

  function flushBuffer(project: string): void {
    const buf = aggregateBuffers.get(project);
    if (!buf || buf.messages.length === 0) return;
    const text = formatAggregatedToolUse(project, buf.messages);
    aggregateBuffers.delete(project);
    postToSlack(text).catch((err) =>
      console.error("Failed to post aggregated message:", err)
    );
  }

  const server = http.createServer((req, res) => {
    if (req.method !== "POST" || req.url !== "/hook") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "not found" }));
      return;
    }

    let body = "";
    req.on("data", (chunk: Buffer) => {
      body += chunk.toString();
      // Limit body size to 1MB
      if (body.length > 1_000_000) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "payload too large" }));
        req.destroy();
      }
    });

    req.on("end", () => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));

      let payload: HookPayload;
      try {
        payload = JSON.parse(body) as HookPayload;
      } catch {
        console.error("Invalid JSON in hook payload:", body.slice(0, 200));
        return;
      }

      handlePayload(payload);
    });
  });

  function handlePayload(payload: HookPayload): void {
    const hookType = payload.hook_type;

    if (hookType === "Notification") {
      const text = formatNotification(payload);
      postToSlack(text).catch((err) =>
        console.error("Failed to post notification:", err)
      );
      return;
    }

    if (hookType === "Stop") {
      const text = formatStop(payload);
      postToSlack(text).catch((err) =>
        console.error("Failed to post stop:", err)
      );
      return;
    }

    if (hookType === "PostToolUse") {
      if (muted) return;

      const text = formatPostToolUse(payload);
      if (!text) return;

      const project = payload.project;
      const existing = aggregateBuffers.get(project);

      if (existing) {
        clearTimeout(existing.timer);
        existing.messages.push(text);
        existing.timer = setTimeout(
          () => flushBuffer(project),
          config.aggregateWindowMs
        );
      } else {
        const timer = setTimeout(
          () => flushBuffer(project),
          config.aggregateWindowMs
        );
        aggregateBuffers.set(project, {
          project,
          messages: [text],
          timer,
        });
      }
      return;
    }

    console.warn("Unknown hook type:", hookType);
  }

  return Object.assign(server, {
    setMuted(value: boolean): void {
      muted = value;
    },
    isMuted(): boolean {
      return muted;
    },
  });
}

export type HookServer = ReturnType<typeof createHookServer>;
