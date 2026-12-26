import { t } from "../src/i18n/index";
import {app} from "electron";
import {join} from "node:path";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {sharedFolder} from "./shared.js";

let share: ReturnType<typeof sharedFolder> | undefined;
export function workspace() {
  return share ??= sharedFolder(join(app.getPath("userData"), "MCP")).catch(e => {
    share = undefined;
    throw e;
  });
}

function config(folder: string) {
  const root = app.isPackaged ? process.resourcesPath : join(__dirname, "..");
  const env: Record<string, string> = {ELECTRON_RUN_AS_NODE: "1"};
  if (app.commandLine.hasSwitch("user-data-dir")) env.FIGURE_STUDIO_PROFILE = join(folder, "..");
  return {
    command: process.execPath,
    args: [join(root, "mcp", "server.mjs"), "--workspace", folder],
    env,
  };
}

export async function connection() {
  const shared = await workspace();
  const params = config(shared.folder);
  return {
    folder: shared.folder, files: await shared.list(),
    json: JSON.stringify({mcpServers: {"figure-studio": params}}, null, 2),
    toml: ["[mcp_servers.figure-studio]", "command = " + JSON.stringify(params.command),
      "args = " + JSON.stringify(params.args),
      "env = { " + Object.entries(params.env).map(([key, value]) => key + " = " + JSON.stringify(value)).join(", ") + " }"].join("\n"),
  };
}

export async function check() {
  const client = new Client({name: "figure-studio-check", version: app.getVersion()});
  const transport = new StdioClientTransport({...config((await workspace()).folder), stderr: "ignore"});
  try {
    await client.connect(transport, {timeout: 10000});
    const {tools} = await client.listTools(undefined, {timeout: 5000});
    if (!tools.some(tool => tool.name === "save_figure")) throw Error(t('공유 폴더에 연결할 수 없습니다.'));
    return tools.length;
  } finally { await client.close(); }
}
