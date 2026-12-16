import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {rolldown} from "rolldown";
import {creationForms} from "../../src/assistant/creation-forms.js";

// Both the downloadable helper and the Electron main process need the schemas,
// not the full authoring catalog and its renderer dependencies.
export const creationModule = () => "export const creationForms = new Map(" + JSON.stringify([...creationForms]) + ")";

/** Package the local process with its verifier and license. No app-server,
 * shell, deployed function or npm install is needed by the downloaded file. */
export async function buildCompanion(repo: string) {
  const license = readFileSync(resolve(repo, "node_modules/jose/LICENSE.md"), "utf8");
  const bundle = await rolldown({
    input: resolve(repo, "scripts/chatgpt/main.ts"),
    platform: "node",
    plugins: [
      {
        name: "inline-creation-forms",
        load(id) {
          if (id !== resolve(repo, "src/assistant/creation-forms.ts")) return;
          return creationModule();
        },
      },
    ],
    external: (id) => id.startsWith("node:"),
  });
  try {
    const {output} = await bundle.generate({
      format: "es",
      banner: "// KICE Figure Studio · ChatGPT local connector · Node.js 22+\n/* jose\n" + license + "\n*/",
    });
    if (output.length !== 1 || output[0].type !== "chunk" || output[0].imports.some((v) => !v.startsWith("node:")))
      throw Error("ChatGPT connector must be self-contained");
    return output[0].code;
  } finally {
    await bundle.close();
  }
}
