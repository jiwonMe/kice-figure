import assert from "node:assert/strict";
import {selectChoice} from "./select.mjs";

export default {
  async cladeLayout({page, insert, h, tap, click, get, wait, drag}) {
    await insert("계통수");
    const layout = page.getByRole("combobox", {name: "가지 배치", exact: true});
    await selectChoice(layout, "horizontal");
    await wait();
    assert.equal((await get()).layout, "horizontal");
    await click("같은 분기점에 추가");
    await wait();
    assert.equal((await get()).tree[2], "F");
    await click("갈래 삭제");
    await wait();
    assert.equal((await get()).tree.length, 2);
    await tap(h("분기 1–2"));
    assert.deepEqual((await get()).tree[0], ["B","A"]);
    await drag(h("B 말단 이동"), 0, 40);
    assert.notDeepEqual((await get()).tree[0], ["B","A"]);
    await selectChoice(layout, "diagonal");
    await wait();
    assert.equal((await get()).layout, "diagonal");
  },
};
