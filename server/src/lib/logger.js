// Minimal structured JSON logger (one line per event, stdout/stderr).
// Never pass message bodies, tokens, passwords or file contents to it.

export function createLogger({ silent = false } = {}) {
  const write = (level, event, data) => {
    if (silent) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...data });
    (level === "error" ? process.stderr : process.stdout).write(line + "\n");
  };
  return {
    info: (event, data = {}) => write("info", event, data),
    warn: (event, data = {}) => write("warn", event, data),
    error: (event, data = {}) => write("error", event, data),
  };
}
