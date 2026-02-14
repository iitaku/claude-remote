import { execSync } from "child_process";

/**
 * Capture the current contents of a tmux pane.
 */
export function capturePane(target: string): string {
  try {
    const output = execSync(
      `tmux capture-pane -t ${escapeTarget(target)} -p -S -50`,
      { encoding: "utf-8", timeout: 5000 }
    );
    return output;
  } catch (err) {
    throw new Error(
      `Failed to capture pane ${target}: ${err instanceof Error ? err.message : err}`
    );
  }
}

/**
 * Send keys to a tmux pane.
 */
export function sendKeys(target: string, keys: string): void {
  try {
    execSync(`tmux send-keys -t ${escapeTarget(target)} ${escapeKeys(keys)}`, {
      timeout: 5000,
    });
  } catch (err) {
    throw new Error(
      `Failed to send keys to ${target}: ${err instanceof Error ? err.message : err}`
    );
  }
}

/**
 * Send literal text to a tmux pane (using -l flag).
 */
export function sendText(target: string, text: string): void {
  try {
    execSync(
      `tmux send-keys -t ${escapeTarget(target)} -l -- ${escapeShellArg(text)}`,
      { timeout: 5000 }
    );
  } catch (err) {
    throw new Error(
      `Failed to send text to ${target}: ${err instanceof Error ? err.message : err}`
    );
  }
}

/**
 * List all tmux panes with their current command.
 */
export function listPanes(): Array<{
  target: string;
  command: string;
  active: boolean;
}> {
  try {
    const output = execSync(
      'tmux list-panes -a -F "#{session_name}:#{window_index}.#{pane_index}|#{pane_current_command}|#{pane_active}"',
      { encoding: "utf-8", timeout: 5000 }
    );
    return output
      .trim()
      .split("\n")
      .filter((l) => l.length > 0)
      .map((line) => {
        const [target, command, active] = line.split("|");
        return { target, command, active: active === "1" };
      });
  } catch (err) {
    throw new Error(
      `Failed to list panes: ${err instanceof Error ? err.message : err}`
    );
  }
}

function escapeTarget(target: string): string {
  return `'${target.replace(/'/g, "'\\''")}'`;
}

function escapeKeys(keys: string): string {
  return `'${keys.replace(/'/g, "'\\''")}'`;
}

function escapeShellArg(arg: string): string {
  return `'${arg.replace(/'/g, "'\\''")}'`;
}
