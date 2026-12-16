import {spawn} from "node:child_process";
import {resolve} from "node:path";
import electron from "electron";

const env = {...process.env};
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(electron, [resolve(import.meta.dirname, "../dist/desktop"), ...process.argv.slice(2)], {env, stdio: "inherit"});
child.on("exit", code => { process.exitCode = code ?? 1; });
