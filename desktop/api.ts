import type {SharedFile} from "./shared.js";

export type OpenFile = {name: string; text: string; token?: string};
export type SaveFile = {title: string; format: "json" | "svg"; text: string; token?: string};
export type Command = "new" | "open" | "save" | "saveAs" | "svg" | "close" | "library" | "mcp" | "chatgpt";
export type DesktopEvent = {command: Command} | {files: OpenFile[]} | {presentation: string; file: OpenFile};
export type ConnectionInfo = {json: string; toml: string; folder: string; files: SharedFile[]};
export interface StudioDesktop {
  locale?(value: string): void;
  chatGPT: () => Promise<{base: string; key: string}>;
  displayed: (id: string, ok: boolean) => void;
  subscribe: (receive: (event: DesktopEvent) => void) => () => void;
  open: () => Promise<OpenFile[]>;
  save: (input: SaveFile) => Promise<{name: string; token?: string} | undefined>;
  connection: () => Promise<ConnectionInfo>;
  check: () => Promise<number>;
  showFolder: () => Promise<void>;
  share: (title: string, text: string) => Promise<string>;
  read: (name: string) => Promise<OpenFile>;
  login: (attempt: string) => Promise<void>;
}
declare global {
  interface Window { figureStudio?: StudioDesktop }
}
