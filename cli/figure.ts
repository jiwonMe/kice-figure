import {readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {parseArgs} from "node:util";
import {Marks, parse, type Spec} from "vega";
import {setDefaultAutoSelectFamilyAttemptTimeout} from "node:net";
import {compileFigureAsync} from "../src/compile.js";
import {renderSVG} from "../src/index.js";

// Allow the first family time to reach the formula service on high-latency links.
setDefaultAutoSelectFamilyAttemptTimeout(3500);

async function compileInput(input: string) {
  try {
    const figure: unknown = JSON.parse(await readFile(input, "utf8"));
    return await compileFigureAsync(figure);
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
  const {positionals, values} = command === "render" ? parseArgs({
    args: files,
    allowPositionals: true,
    options: {
      portable: {type: "boolean"},
      fonts: {type: "string", multiple: true}
    }
  }) : {positionals: files, values: {}};
  const [input, output, ...extra] = positionals;
  if (!["compile", "render"].includes(command) || !input || extra.length) {
    throw new Error("Usage: node dist/cli/figure.js render [--portable [--fonts path]...] <figure.json> [output.svg]\n       node dist/cli/figure.js compile <figure.json> [output.json]\n       node dist/cli/figure.js validate <figure.json> ...");
  }
  if (values.fonts && !values.portable) throw new Error("--fonts requires --portable");
  if (output && resolve(input) === resolve(output)) {
    throw new Error("Choose an output path different from the input figure");
  }
  const spec = await compileInput(input);
  const result = command === "compile" ? JSON.stringify(spec, null, 2)
    : await renderSVG(spec, values.portable ? {portable: true, fonts: values.fonts} : {});
  if (output) await writeFile(output, result + "\n");
  else process.stdout.write(result + "\n");
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
