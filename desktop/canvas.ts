import {t} from "../src/i18n/index.js";
import {randomBytes} from "node:crypto";
import {readFile, writeFile, rm} from "node:fs/promises";
import {createConnection, createServer, type Socket} from "node:net";
import {join} from "node:path";
import {channel, requestId} from "./presentation.js";
import {limit} from "./shared.js";
import type {CanvasState, DesktopEvent} from "./api.js";
import {canvasEdit} from "./mcp/change.js";
import type {Edit} from "./mcp/editing.js";

// A private, short-lived capability outside the shared folder. No TCP,
// arbitrary IPC channels or tab enumeration. The editor also checks the tab
// and revision immediately before committing to its undo stack.
const ticket = (profile: string) => join(profile, "mcp-canvas.session");
const token = () => randomBytes(20).toString("hex");
function receive(socket: Socket, onMessage: (value: string) => void) {
  let data = "";
  socket.setTimeout(30000, () => socket.destroy());
  socket.setEncoding("utf8").on("data", chunk => {
    data += chunk;
    if (data.length > limit + 65536) return socket.destroy();
    if (!data.endsWith("\n")) return;
    socket.pause();
    onMessage(data);
  });
}

export function canvasHost(profile: string, send: (event: DesktopEvent) => void) {
  let stop: (() => void) | undefined;
  const waiting = new Map<string, Socket>();
  let tail = Promise.resolve();
  async function toggle(enabled: boolean) {
    if (stop) {
      stop();
      stop = undefined;
      await rm(ticket(profile), {force: true});
    }
    if (!enabled) return;
    const id = token(), key = token();
    const sockets = new Set<Socket>();
    const server = createServer(socket => {
      if (sockets.size >= 8) return socket.destroy();
      const canvas = token();
      sockets.add(socket);
      socket.on("error", () => socket.destroy());
      socket.on("close", () => { sockets.delete(socket); waiting.delete(canvas); });
      receive(socket, data => {
        try {
          const request = JSON.parse(data);
          if (request.key !== key || !sockets.has(socket)) return socket.destroy();
          waiting.set(canvas, socket);
          send({canvas, edit: request.edit === undefined ? undefined : canvasEdit.parse(request.edit)});
        } catch { socket.destroy(); }
      });
    });
    await new Promise<void>((resolve, reject) => {
      server.on("error", reject);
      server.listen(channel(id), resolve);
    });
    stop = () => {
      server.close();
      for (const socket of sockets) socket.destroy();
      sockets.clear();
      waiting.clear();
    };
    try {
      await rm(ticket(profile), {force: true});
      await writeFile(ticket(profile), JSON.stringify({id, key}), {mode: 0o600, flag: "wx"});
    } catch (error) { stop(); stop = undefined; throw error; }
  }
  return {
    enable(enabled: boolean) {
      const next = tail.then(() => toggle(enabled));
      tail = next.catch(() => {});
      return next;
    },
    reply(id: string, state?: CanvasState) {
      const socket = waiting.get(id);
      if (!socket) return;
      waiting.delete(id);
      const value = JSON.stringify(state ?? null);
      socket.end((Buffer.byteLength(value) <= limit ? value : "null") + "\n");
      socket.resume();
    },
  };
}

export async function canvasRequest(profile: string, signal: AbortSignal, edit?: {revision: string; change: Edit}) {
  const unavailable = Error(t('공유 중인 탭이 없거나 변경되었습니다. 앱의 로컬 MCP 서버에서 현재 탭 편집을 허용하고 get_canvas로 다시 확인하세요.'));
  const {id, key} = await readFile(ticket(profile), "utf8").then(JSON.parse).catch(() => ({}));
  if (!requestId.test(id) || !requestId.test(key)) throw unavailable;
  signal.throwIfAborted();
  return new Promise<CanvasState>((resolve, reject) => {
    const socket = createConnection({path: channel(id), signal});
    socket.on("error", () => reject(unavailable));
    socket.on("close", () => reject(unavailable));
    receive(socket, data => {
      socket.destroy();
      try {
        const result = JSON.parse(data);
        if (!result?.revision || !result.figure) throw unavailable;
        resolve(result);
      } catch { reject(unavailable); }
    });
    socket.write(JSON.stringify({key, edit}) + "\n");
  });
}
