import assert from "node:assert/strict";
import fs from "node:fs";
const studio = (p) => p.locator(".art-studio");
const button = (p, name) => studio(p).getByRole("button", {name, exact: true}).first();
const enter = async (page) => {
  await page.locator(".start-drawing").getByText("삽화·주석", {exact: true}).click();
  await studio(page).waitFor();
};
async function sample(page) {
  await enter(page);
  await button(page, "해안 침식 지형").click();
  await page.locator(".ink-board").waitFor();
}
export default {
  async illustrationGateway({page, wait, shot, json}) {
    await page.goto("https://figure.test/?new");
    const base = "https://gateway.test/v1";
    const token = "fixture-gateway";
    const banana = "vendor-lab/nanobanana-3";
    const gpt = "proxy/gpt-image-2";
    const calls = [];
    const [cart, edit] = JSON.parse(fs.readFileSync("examples/illustrations/cart.figure.json", "utf8")).marks;
    const raw = cart.url.split(",")[1];
    await page.route(base + "/**", async (route) => {
      const req = route.request();
      const path = req.url().slice(base.length);
      assert.equal(req.headers().authorization, "Bearer " + token);
      if (path === "/models")
        return route.fulfill({
          json: {
            data: [
              {id: banana, architecture: {output_modalities: ["image", "text"]}},
              {id: gpt},
              {id: "chat-only", architecture: {input_modalities: ["text", "image"], output_modalities: ["text"]}},
            ],
          },
        });
      calls.push(path);
      if (path === "/chat/completions") {
        const q = req.postDataJSON();
        assert.equal(q.model, banana);
        assert.equal(q.image_config.image_size, "1K");
        assert.deepEqual(q.modalities, ["image", "text"]);
        return route.fulfill({json: {choices: [{message: {images: [{image_url: {url: cart.url}}]}}]}});
      }
      if (path === "/images/generations") {
        const q = req.postDataJSON();
        assert.equal(q.model, gpt);
        assert.equal(q.size, "1536x1024");
        assert.ok(!("safety_identifier" in q));
        return route.fulfill({json: {data: [{b64_json: raw}]}});
      }
      assert.equal(path, "/images/edits");
      assert.match(req.headers()["content-type"], /^multipart\/form-data/);
      const data = req.postDataBuffer().toString("latin1");
      assert.ok(data.includes('name="model"\r\n\r\n' + gpt));
      assert.ok(data.includes('name="image"; filename="reference.'));
      assert.ok(!data.includes(token));
      await route.fulfill({json: {data: [{b64_json: edit.url.split(",")[1]}]}});
    });
    await enter(page);
    const dialog = studio(page);
    const field = (label) => dialog.getByLabel(label, {exact: true});
    await dialog.locator(".art-server").click();
    await field("이미지 Base URL").fill(base + "/");
    await field("이미지 API 키").fill(token);
    await button(page, "서버 모델 목록 확인").click();
    await dialog.getByText("선택한 모델을 목록에서 확인했습니다.").waitFor();
    await button(page, "Nano Banana").click();
    assert.equal(await field("이미지 모델 ID").inputValue(), banana);
    assert.match(await field("이미지 요청 방식").locator("option:checked").innerText(), /Chat Completions/);
    await button(page, "GPT Image").click();
    assert.equal(await field("이미지 모델 ID").inputValue(), gpt);
    assert.equal(await field("이미지 Base URL").inputValue(), base + "/");
    assert.equal(await field("이미지 API 키").inputValue(), token);
    await shot("art-gateway-settings");
    await button(page, "Nano Banana").click();
    await button(page, "이미지 연결 저장").click();
    const picker = field("생성 모델");
    await picker.waitFor();
    assert.deepEqual(await picker.locator("option").evaluateAll((opts) => opts.map((o) => o.value)), [banana, gpt]);
    const prompt = field("그림 설명");
    await prompt.fill("역학 수레 한 대");
    await shot("art-gateway-picker");
    await button(page, "삽화 생성").click();
    await dialog.locator(".ink-board").waitFor();
    assert.deepEqual(calls, ["/chat/completions"]);
    await button(page, "이미지 생성").click();
    await picker.selectOption(gpt);
    await page.waitForFunction((gpt) => document.querySelector(".art-server b")?.textContent === gpt, gpt);
    await page.reload();
    await enter(page);
    await picker.waitFor();
    assert.equal(await picker.inputValue(), gpt);
    await prompt.fill("수레 한 대를 정측면에서");
    await prompt.press("Control+Enter");
    await dialog.locator(".ink-board").waitFor();
    await button(page, "현재 그림을 참고해 다시 그리기").click();
    await prompt.fill("추 두 개");
    await button(page, "참고 그림으로 생성").click();
    await dialog.getByAltText("새 그림").waitFor();
    await dialog.locator(".art-screen .art-primary").click();
    await button(page, "삽화 넣기").click();
    await page.locator(".drawing image").waitFor();
    assert.deepEqual(calls, ["/chat/completions", "/images/generations", "/images/edits"]);
    assert.doesNotMatch(JSON.stringify((await json()).marks[0]), /fixture-gateway|gateway\.test|proxy\/gpt-image/);
  },
  async illustrationShared({page, wait, expectConsoleError}) {
    await page.goto("https://figure.test/?new");
    const base = "https://shared.test/v1";
    const token = "fixture-drawing";
    expectConsoleError(
      base + "/images/generations",
      "Failed to load resource: the server responded with a status of 402 (Payment Required)",
    );
    let requests = 0,
      models = 0;
    const id = "local-banana-eval-v1";
    await page.route(base + "/**", async (route) => {
      const req = route.request();
      assert.equal(req.headers().authorization, "Bearer " + token);
      if (req.url() === base + "/models") {
        models++;
        return route.fulfill({json: {data: [{id, name: "Nano Banana 3"}, {id: "text-model"}]}});
      }
      requests++;
      assert.equal(req.url(), base + "/images/generations");
      assert.equal(req.postDataJSON().model, id);
      return route.fulfill({status: 402, json: {error: {message: token}}});
    });
    await page.locator(".ai-quick").click();
    await page.getByRole("button", {name: "AI 연결 설정", exact: true}).click();
    const field = (label) => page.getByLabel(label, {exact: true});
    await field("Base URL").fill(base);
    await field("API 키").fill(token);
    await field("모델 이름").fill("text-model");
    await page.getByRole("button", {name: "연결 설정 저장", exact: true}).click();
    await page.locator(".ai-config").waitFor({state: "hidden"});
    await page.getByRole("button", {name: "평가원 삽화 생성·주석"}).click();
    await field("생성 모델").waitFor();
    assert.equal(await field("생성 모델").inputValue(), id);
    assert.ok(models >= 1);
    await field("그림 설명").fill("올챙이");
    await button(page, "삽화 생성").click();
    await studio(page)
      .getByText(/이미지 API 402/)
      .waitFor();
    await wait(250);
    assert.equal(requests, 1);
    assert.ok(!(await studio(page).textContent()).includes(token));
    await studio(page).locator(".art-server").click();
    const shared = studio(page).getByRole("checkbox", {name: /도판 AI와 같은/});
    assert.ok(await shared.isChecked());
    await shared.uncheck();
    await field("이미지 Base URL").fill("https://another.test/api/v1");
    await page.route("https://another.test/**", async (route) => {
      assert.ok(!route.request().headers().authorization);
      await route.fulfill({json: {data: [{id: "gpt-image-1"}]}});
    });
    await button(page, "서버 모델 목록 확인").click();
    await studio(page).getByText("선택한 모델을 목록에서 확인했습니다.").waitFor();
    assert.equal(await field("이미지 모델 ID").inputValue(), "gpt-image-1");
  },
  async illustrationTools({page, shot, wait, json}) {
    await sample(page);
    const dlg = studio(page);
    const entries = dlg.locator(".ink-entry");
    assert.equal(await entries.count(), 4);
    const r = await dlg.locator(".ink-board image").boundingBox();
    const point = (x, y) => [r.x + r.width * x, r.y + r.height * y];
    async function draw(start, end) {
      await page.mouse.move(...point(...start));
      await page.mouse.down();
      await page.mouse.move(...point(...end), {steps: 6});
      await page.mouse.up();
      await wait(80);
    }
    await button(page, "지시선 도구").click();
    await draw([0.156, 0.472], [0.132, 0.273]);
    await draw([0.711, 0.655], [0.664, 0.328]);
    assert.equal(await entries.count(), 6);
    assert.equal((await entries.nth(0).textContent()).trim(), "B");
    await page.keyboard.press("Escape");
    const text = dlg.locator('[data-note="5"] [data-type="caption"] text');
    await text.dblclick();
    const field = dlg.getByLabel("주석 글자 편집");
    await field.fill("B 지점");
    await field.press("Enter");
    await text.filter({hasText: "B 지점"}).waitFor();
    await text.click({button: "right"});
    await dlg.getByRole("menu").getByText("꺾은선").click();
    await dlg.locator('[data-note="5"] [data-handle="via"]').waitFor();
    await shot("ink-bends");
    await page.keyboard.press("Escape");
    await button(page, "보조선 도구").click();
    await page.keyboard.down("Shift");
    await draw([0.2, 0.754], [0.712, 0.773]);
    await page.keyboard.up("Shift");
    assert.equal(await entries.count(), 7);
    await page.keyboard.press("Escape");
    await entries.first().click();
    await entries.nth(1).click({modifiers: ["Control"]});
    assert.equal(await dlg.locator(".ink-items>div[data-active=true]").count(), 2);
    await page.keyboard.press("Control+d");
    assert.equal(await entries.count(), 9);
    await page.keyboard.press("Control+z");
    assert.equal(await entries.count(), 7);
    await button(page, "인쇄 미리보기").click();
    assert.equal(await dlg.locator(".art-grip").count(), 0);
    await button(page, "그림만").click();
    assert.equal(await dlg.locator(".art-note").count(), 0);
    await button(page, "편집").click();
    await button(page, "삽화 넣기").click();
    const layer = page.locator("svg [data-layer] image").first();
    await layer.waitFor();
    await wait(250);
    const plate = (await json()).marks[0];
    assert.equal(plate.notes.length, 7);
    assert.equal(plate.notes[5].text, "B 지점");
    assert.ok(plate.notes[5].via);
    assert.ok(Math.abs(plate.notes[6].a.y - plate.notes[6].b.y) < 0.00001);
    await layer.dblclick({position: {x: 80, y: 75}});
    await studio(page).waitFor();
    assert.equal(await entries.count(), 7);
    await page.keyboard.press("Escape");
    await studio(page).waitFor({state: "hidden"});
    await wait(310);
    await page.reload();
    await page.locator("svg [data-layer] image").first().waitFor();
    await wait();
    const after = (await json()).marks[0];
    assert.equal(after.notes[5].text, "B 지점");
    assert.equal(after.url.length, plate.url.length);
  },

  async illustrationGenerate({page, wait, shot, json}) {
    await page.goto("https://figure.test/?new");
    const model = "google/gemini-nano-banana-3";
    const token = "fixture-owner-dummy";
    const reqs = [];
    const cart = JSON.parse(fs.readFileSync("examples/illustrations/cart.figure.json", "utf8")).marks;
    let count = 0;
    await page.route("https://openrouter.ai/api/v1/**", async (route) => {
      const r = route.request();
      assert.equal(r.headers().authorization, "Bearer " + token);
      if (r.url().endsWith("/models"))
        return route.fulfill({
          json: {data: [{id: model}, {id: "chat-only", architecture: {output_modalities: ["text"]}}]},
        });
      assert.equal(r.url(), "https://openrouter.ai/api/v1/images");
      const body = r.postDataJSON();
      assert.equal(body.model, model);
      assert.equal(body.resolution, "1K");
      assert.equal(body.response_format, "b64_json");
      assert.ok(!JSON.stringify(body).includes(token));
      assert.match(body.prompt, /KICE/);
      assert.match(body.prompt, /역학 수레/);
      reqs.push(body);
      const item = cart[count++ % 2];
      await route.fulfill({json: {data: [{b64_json: item.url.split(",")[1]}]}});
    });
    await enter(page);
    const dialog = studio(page);
    await dialog.locator(".art-server").click();
    const settings = dialog.locator(".art-settings");
    await button(page, "OpenRouter 서버").click();
    await settings.getByLabel("이미지 API 키", {exact: true}).fill(token);
    await button(page, "서버 모델 목록 확인").click();
    await dialog.getByText("선택한 모델을 목록에서 확인했습니다.", {exact: true}).waitFor();
    await shot("ink-generation-settings");
    await button(page, "이미지 연결 저장").click();
    await settings.waitFor({state: "hidden"});
    await page.reload();
    await enter(page);
    await dialog.getByLabel("그림 설명", {exact: true}).fill("역학 수레 한 대");
    await button(page, "삽화 생성").click();
    await dialog.locator(".ink-board").waitFor();
    assert.equal(reqs.length, 1);
    assert.equal(reqs[0].input_references, undefined);
    await button(page, "현재 그림을 참고해 다시 그리기").click();
    await dialog.getByLabel("그림 설명", {exact: true}).fill("역학 수레 위 추를 두 개로");
    await button(page, "참고 그림으로 생성").click();
    await dialog.getByAltText("새 그림").waitFor();
    assert.equal(reqs.length, 2);
    assert.match(reqs[1].input_references[0].image_url.url, /^data:image\//);
    await wait(200);
    await shot("ink-candidate");
    await dialog.locator(".art-screen .art-primary").click();
    await button(page, "삽화 넣기").click();
    await page.locator("svg [data-layer] image").first().waitFor();
    const plate = (await json()).marks[0];
    assert.equal(plate.type, "bitmapPlate");
    assert.doesNotMatch(JSON.stringify(plate).replace(plate.url, ""), /openrouter|fixture-owner|추를 두 개로/);
    assert.equal(count, 2);
  },

  async illustrationPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("https://figure.test/?new");
    await page.locator(".ai-quick").first().click();
    await page.getByRole("button", {name: "평가원 삽화 생성·주석"}).click();
    await studio(page).waitFor();
    await wait(400);
    await shot("ink-phone-form");
    await button(page, "예시·불러오기").click();
    await button(page, "역학 수레 · 생성").click();
    await page.locator(".ink-board").waitFor();
    await wait(180);
    await shot("ink-phone-canvas");
    const box = await studio(page).boundingBox();
    assert.ok(box.x >= 8 && box.y >= 18 && box.width < 390 && box.height < 844);
    assert.ok(await studio(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await button(page, "속성").click();
    await wait();
    await shot("ink-phone-settings");
    await button(page, "삽화 넣기").click();
    await page.locator("svg [data-layer] image").first().waitFor();
  },

  async illustration({page, shot, wait}) {
    await enter(page);
    await wait(500);
    const frame = await studio(page).boundingBox();
    assert.ok(frame.x > 50 && frame.y > 35 && frame.width >= 1220 && frame.height >= 812);
    await button(page, "삽화 창 넓히기").click();
    await wait(290);
    const large = await studio(page).boundingBox();
    await shot("ink-roomy");
    assert.ok(
      large.width > frame.width + 65 && large.height > frame.height + 38 && large.x > 15 && large.y > 15,
      JSON.stringify({large, frame}),
    );
    await button(page, "기본 크기로").click();
    assert.equal(await studio(page).evaluate((el) => getComputedStyle(el).backgroundColor), "rgb(44, 44, 44)");
    await shot("illustration-empty");
    await button(page, "해안 침식 지형").click();
    await page.locator(".ink-board").waitFor();
    await wait();
    await shot("illustration-sample");
    await page.locator(".ink-entry").filter({hasText: "시 아치"}).click();
    await wait();
    await shot("illustration-detail");
    await button(page, "삽화 넣기").click();
    await page.locator("svg [data-layer] image").first().waitFor();
    await wait(350);
    await shot("illustration-applied");
  },
};
