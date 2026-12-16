import {createConnection, type Socket} from "node:net";
import {createHash} from "node:crypto";
import type {OpenFile} from "./api.js";
import type {sharedFolder} from "./shared.js";

export const displaySwitch = "--figure-studio-show=";
export const requestId = /^[a-f0-9]{40}$/;
export const channel = (id: string) => process.platform === "win32"
  ? "\\\\.\\pipe\\figure-studio-" + id : "/tmp/figure-studio-" + id + ".sock";
export const digest = (text: string) => createHash("sha256").update(text).digest("hex");
const waiting = new Map<string, Socket>();

// The other process supplies only a shared filename and its digest. No
// document contents, arbitrary paths or renderer state are returned to it.
export function receivePresentation(id: string, folder: () => ReturnType<typeof sharedFolder>,
  display: (file: OpenFile) => void) {
  if (!requestId.test(id) || waiting.has(id)) return;
  const socket = createConnection(channel(id));
  waiting.set(id, socket);
  socket.setTimeout(30000, () => socket.destroy());
  socket.on("error", () => socket.destroy());
  socket.on("close", () => waiting.delete(id));
  let message = "";
  socket.setEncoding("utf8").on("data", async chunk => {
    message += chunk;
    if (message.length > 1024) return socket.destroy();
    if (!message.endsWith("\n")) return;
    socket.pause();
    try {
      const {name, hash} = JSON.parse(message);
      const text = await (await folder()).read(name);
      if (digest(text) !== hash || JSON.parse(text)?.figureVersion !== 1) throw Error();
      if (!socket.destroyed) display({name, text});
    } catch { socket.destroy(); }
  });
}
export function displayed(id: string, ok: boolean) {
  const socket = waiting.get(id);
  if (socket) {
    waiting.delete(id);
    socket.end(ok ? "ok" : "failed");
    socket.resume();
  }
}
