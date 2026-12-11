import {readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {Marks, parse, type Spec} from "vega";
import {compileFigureInput} from "../src/compile.js";
import {renderSVG} from "../src/index.js";

async function compileInput(input: string) {
  try {
    const figure: unknown = JSON.parse(await readFile(input, "utf8"));
    return compileFigureInput(figure);
  } catch (error) {
    throw new Error(input + ": " + (error instanceof Error ? error.message : String(error)), {cause: error});
  }
}

function checkRegisteredMarks(marks: Spec["marks"], scope = "marks") {
  for (const [index, mark] of (marks ?? []).entries()) {
    const path = scope + "[" + index + "]";
    if (!Object.hasOwn(Marks, mark.type)) {
      throw new Error(path + ".type names an unregistered Vega mark: " + mark.type);
    }
    if (mark.type === "group") checkRegisteredMarks(mark.marks, path + ".marks");
  }
}

async function main([command, ...files]: string[]) {
  if (command === "validate" && files.length) {
    for (const file of files) {
      const spec = await compileInput(file);
      try {
        checkRegisteredMarks(spec.marks);
        parse(spec);
      } catch (error) {
        throw new Error(file + ": " + (error instanceof Error ? error.message : String(error)), {cause: error});
      }
      console.log(file + " OK");
    }
    return;
  }
  const [input, output, ...extra] = files;
  if (!["compile", "render"].includes(command) || !input || extra.length) {
    throw new Error("Usage: node dist/cli/figure.js <compile|render> <figure.json> [output]\n       node dist/cli/figure.js validate <figure.json> ...");
  }
  if (output && resolve(input) === resolve(output)) {
    throw new Error("Choose an output path different from the input figure");
  }
  const spec = await compileInput(input);
  const result = command === "compile" ? JSON.stringify(spec, null, 2) : await renderSVG(spec);
  if (output) await writeFile(output, result + "\n");
  else process.stdout.write(result + "\n");
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
