import {contextBridge, ipcRenderer} from "electron";
import type {DesktopEvent, StudioDesktop} from "./api.js";

// No ipcRenderer, filesystem paths supplied by the page, or arbitrary channels.
const bridge: StudioDesktop = {
  locale: value => ipcRenderer.send("studio:locale", value),
  chatGPT: () => ipcRenderer.invoke("studio:chatgpt"),
  enableCanvas: enabled => ipcRenderer.invoke("studio:canvas", enabled),
  canvasReply: (id, state) => ipcRenderer.send("studio:canvas-reply", id, state),
  displayed: (id, ok) => ipcRenderer.send("studio:displayed", id, ok),
  subscribe(receive) {
    const listener = (_: unknown, event: DesktopEvent) => receive(event);
    ipcRenderer.on("studio:event", listener);
    ipcRenderer.send("studio:ready");
    return () => ipcRenderer.removeListener("studio:event", listener);
  },
  open: () => ipcRenderer.invoke("studio:open"),
  save: input => ipcRenderer.invoke("studio:save", input),
  connection: () => ipcRenderer.invoke("studio:connection"),
  check: () => ipcRenderer.invoke("studio:check"),
  showFolder: () => ipcRenderer.invoke("studio:folder"),
  share: (title, text) => ipcRenderer.invoke("studio:share", title, text),
  read: name => ipcRenderer.invoke("studio:read", name),
  login: attempt => ipcRenderer.invoke("studio:login", attempt),
};
contextBridge.exposeInMainWorld("figureStudio", bridge);
window.addEventListener("DOMContentLoaded", () => {
  document.documentElement.dataset.desktop = process.platform === "darwin" ? "mac" : "windows";
}, {once: true});
