import {spawn} from "node:child_process";
import {randomBytes} from "node:crypto";
import {existsSync} from "node:fs";
import {createServer, type Socket} from "node:net";
import {basename, dirname, join, relative, resolve} from "node:path";
import {channel, digest, displaySwitch} from "../presentation.js";

// Only the bundled Electron runtime can launch its own editor. No command,
// shell arguments or executable paths are accepted from an MCP caller.
export function desktopDisplay(folder?: string) {
  if (!folder || !process.versions.electron || basename(folder) !== "MCP") return;
  const entry = resolve(import.meta.dirname, "../desktop");
  const packaged = relative(join(process.resourcesPath, "mcp"), import.meta.dirname) === "";
  if (!packaged && (!/^electron(\.exe)?$/i.test(basename(process.execPath)) || !existsSync(join(entry, "main.cjs"))))
    return;
  const args = packaged ? [] : [entry];
  // An app started with an alternate profile (e.g. in the integration suite)
  // must deliver the new tab to that profile, never to the default one.
  if (process.env.FIGURE_STUDIO_PROFILE === dirname(folder))
    args.push("--user-data-dir=" + dirname(folder));
  return (name: string, text: string, signal: AbortSignal) => new Promise<boolean>(resolve => {
    const id = randomBytes(20).toString("hex");
    const server = createServer();
    let peer: Socket | undefined;
    let done = false;
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, 30000);
    function finish(opened: boolean) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      peer?.destroy();
      if (server.listening) server.close();
      resolve(opened);
    }
    server.on("error", cancel);
    server.on("connection", socket => {
      if (done || peer) return socket.destroy();
      peer = socket;
      server.close();
      socket.on("error", cancel);
      let reply = "";
      socket.setEncoding("utf8").on("data", chunk => {
        reply += chunk;
        if (reply.length > 16) cancel();
      });
      socket.on("end", () => finish(reply === "ok"));
      socket.write(JSON.stringify({name, hash: digest(text)}) + "\n");
    });
    if (signal.aborted) return cancel();
    signal.addEventListener("abort", cancel, {once: true});
    server.listen(channel(id), () => {
      if (done) return;
      const env = {...process.env};
      delete env.ELECTRON_RUN_AS_NODE;
      delete env.NODE_OPTIONS;
      delete env.NODE_PATH;
      try {
        const child = spawn(process.execPath, [...args, displaySwitch + id], {
          env, stdio: "ignore", detached: true, windowsHide: true,
        });
        child.once("error", cancel);
        child.unref();
      } catch { cancel(); }
    });
  });
}
