import {readdirSync} from "node:fs";
import {join} from "node:path";

/** Use the actual exam inventory so an omitted or renamed fixture fails the check. */
export function circuitReferences(root: string) {
  const folder = "reference/10_회로";
  const seen = new Set<string>();
  return readdirSync(join(root, folder), {recursive: true, encoding: "utf8"})
    .filter((file) => file.endsWith(".png"))
    .sort()
    .map((file) => {
      const id = file.normalize().match(/_(\d{4}-[A-Z]+-[a-z0-9]+-Q\d+-F\d+)\.png$/)?.[1];
      if (!id || seen.has(id)) throw new Error("Unexpected or duplicate circuit reference: " + file);
      seen.add(id);
      return {id, reference: join(folder, file), regions: {}};
    });
}
