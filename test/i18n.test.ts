import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {join} from "node:path";
import test from "node:test";
import ts from "typescript";
import {matchLocale, setLocale, t} from "../src/i18n/index.js";

const dictionary: Record<string, string> = Object.assign({}, ...readdirSync("editor/i18n/en")
  .map(file => JSON.parse(readFileSync(join("editor/i18n/en", file), "utf8"))));
const sources = (directory: string): string[] => readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
  const path = join(directory, entry.name);
  if (entry.isDirectory()) return ["node_modules", "test", "i18n"].includes(entry.name) ? [] : sources(path);
  return /\.tsx?$/.test(entry.name) ? [path] : [];
});
const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\d+)/g)].map(match => match[1]))].sort().join();

test("every literal message has an English translation", () => {
  const missing: string[] = [];
  for (const path of ["editor", "desktop", "src"].flatMap(sources)) {
    const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
    const names = new Set<string>();
    for (const statement of file.statements) {
      if (!ts.isImportDeclaration(statement) || !/i18n\/index/.test(statement.moduleSpecifier.getText())) continue;
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      for (const item of bindings.elements)
        if ((item.propertyName ?? item.name).text === "t") names.add(item.name.text);
    }
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) {
        const key = node.arguments[0];
        if (key && ts.isStringLiteralLike(key) && /[가-힣ㄱ-ㅎ]/.test(key.text) && !(key.text in dictionary))
          missing.push(`${path}: ${key.text}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  assert.deepEqual(missing, []);
});

test("translations keep the placeholders of their source", () => {
  const broken = Object.entries(dictionary).filter(([source, english]) => placeholders(source) !== placeholders(english));
  assert.deepEqual(broken, []);
});

test("messages fill placeholders and fall back to Korean", () => {
  assert.equal(t("레이어 {0}개", 2), "레이어 2개");
  setLocale("en", {"레이어 {0}개": "{0} {0:layer|layers}"});
  try {
    assert.equal(t("레이어 {0}개", 1), "1 layer");
    assert.equal(t("레이어 {0}개", 3), "3 layers");
    assert.equal(t("번역 없음"), "번역 없음");
  } finally { setLocale("ko"); }
  assert.equal(matchLocale("ko-KR"), "ko");
  assert.equal(matchLocale("ja-JP"), "en");
});
