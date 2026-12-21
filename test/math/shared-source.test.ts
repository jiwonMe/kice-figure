import assert from "node:assert/strict";
import {test} from "node:test";
import {gzipSync} from "node:zlib";
import {readSharedSource} from "../../src/math/shared-source.js";

const link = (value: string | Buffer) => "#kicedraw=v1." + gzipSync(value).toString("base64url");

test("KICEDraw share links keep the edited document, UTF-8 labels and physical width", async () => {
  const source = '# @code: CAL-01\n@printWidthMm: 74.5\n# 넓이와 각도 θ\n@let: stop = 1.75\n';
  assert.equal(await readSharedSource(link(source)), source);
  assert.equal((await readSharedSource(link("가".repeat(60000)))).length, 60000);
});

test("reject wrong versions, corruption, oversized documents, invalid UTF-8 and empty links", async () => {
  const example = link("A: FreePoint(1,1)");
  for (const value of [
    example.slice(0, -5), example.replace("v1.", "v2."), example + "?", "#kicedraw=v1.",
    link("  "), link("a\0b"), link("가".repeat(60001)), link(Buffer.from([255])), "#kicedraw=v1." + "A".repeat(65537),
  ]) await assert.rejects(readSharedSource(value));
});
