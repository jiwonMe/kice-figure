import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {selectChoice} from "./select.mjs";
const target = "https://vision.test/v1";
const connected = (page, name) => page.getByRole("button", {name, exact: true});
const button = (page, name) => connected(page, name).click();
const field = (page, name) => page.getByLabel(name, {exact: true});
async function start(page) {
  await page.goto("https://figure.test/");
  await page.locator(".ai-quick").click();
  await page.locator(".ai-panel").waitFor();
}
async function configure(page, {reviews = 2, examples = 3, wire = "chat", lookup = "attach", output = "auto"} = {}) {
  await button(page, "AI 연결 설정");
  await field(page, "Base URL").fill(target + "/");
  await field(page, "API 키").fill("test-only-fixture");
  await field(page, "모델 이름").fill("vision-1");
  await selectChoice(field(page, "API 방식"), wire);
  await selectChoice(field(page, "응답 형식"), output);
  await selectChoice(field(page, "자동 이미지 검토"), "" + reviews);
  await selectChoice(field(page, "자동 참고 기출"), "" + examples);
  if (examples) await selectChoice(field(page, "이미지 검색 시점"), lookup);
  await button(page, "연결 설정 저장");
  await page.locator(".ai-config").waitFor({state: "hidden"});
}
const textArea = (page) => field(page, "도판 요청");
async function type(page, value) {
  // The backdrop and focus trap leave only after storage commits. Playwright's
  // programmatic fill can otherwise reach the composer behind the dialog.
  await page.locator(".ai-config").waitFor({state: "hidden"});
  await textArea(page).fill(value);
  await textArea(page).press("Enter");
}
function received(page, step = "finished") {
  return page.locator(`.ai-progress[data-step="${step}"]`).waitFor({timeout: 15000});
}
const add = (value) => ({op: "add", path: "/marks/-", value});
const replace = (path, value) => ({op: "replace", path, value});
const element = (text, x = 70) => ({type: "text", x, y: 70, text});
const mathGrips = (request) => {
  const info = request.split("\n").find((row) => row.startsWith('{"artboard":') && row.includes('"mathControls":'));
  assert(info, request.slice(-390));
  return JSON.parse(info).layers[0].mathControls;
};
const done = {summary: "이미지를 검토했습니다.", done: true, patch: []};
const attributes = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization,content-type,x-figure-studio",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-private-network": "true",
};
async function service(page, script) {
  const log = [];
  await page.route("https://vision.test/**", async (route) => {
    const req = route.request();
    const reply = (data) => route.fulfill({headers: attributes, ...data});
    if (req.method() === "OPTIONS") return reply({status: 204});
    if (req.method() === "GET") return reply({json: {data: [{id: "vision-1"}, {id: "vision-2"}]}});
    const payload = req.postDataJSON();
    const input = payload.input?.[0].content ?? payload.messages[1].content;
    const record = {
      url: req.url(),
      key: req.headers().authorization,
      payload,
      images: input.filter((c) => c.image_url).map((c) => c.image_url.url ?? c.image_url),
      words: input.map((c) => c.text || "").join("\n"),
    };
    log.push(record);
    const value = await script(log.length - 1, record);
    if (!value) return route.abort().catch(() => {});
    const text = typeof value === "string" ? value : JSON.stringify(value);
    if (payload.input) return reply({json: {output: [{type: "message", content: [{type: "output_text", text}]}]}});
    const frame = (content) => "data: " + JSON.stringify({choices: [{delta: {content}}]}) + "\n\n";
    return reply({
      contentType: "text/event-stream",
      body: frame(text.slice(0, 10)) + frame(text.slice(10)) + "data: [DONE]\n\n",
    });
  });
  return log;
}
async function attachExam(page, ids = ["2025-CSAT-earth1-Q16-F01"]) {
  const files = await Promise.all(
    ids.map(async (id) => ({
      name: "비공개.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        await page.evaluate(
          async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())),
          "/library/" + id + ".png",
        ),
      ),
    })),
  );
  await field(page, "첨부할 이미지 파일").setInputFiles(files);
  await connected(page, "첨부 이미지 " + ids.length + " 확대").waitFor();
}
export default {
  async creationMath({page, shot, json, wait}) {
    await start(page);
    await button(page, "창작 도구 열기");
    const dlg = page.locator(".creation-dialog");
    const search = field(dlg, "창작 도구 검색");
    await search.fill("삼각형 작도");
    await search.press("Enter");
    const side = field(dlg, "BC 길이");
    await side.fill("12");
    await dlg.getByRole("alert").filter({hasText: "두 변"}).waitFor();
    await side.fill("8");
    await selectChoice(field(dlg, "보조선"), "median");
    await field(dlg, "보조선 끝점").fill("M");
    await selectChoice(field(dlg, "음영"), "left");
    await dlg.locator('.creation-view[data-stale="false"] img').waitFor();
    await wait(150);
    await shot("create-triangle");
    await button(dlg, "그림 복제");
    await selectChoice(field(dlg, "보조선"), "bisector");
    await field(dlg, "보조선 끝점").fill("D");
    await selectChoice(field(dlg, "음영"), "right");
    await dlg.locator('.creation-view[data-stale="false"] img').waitFor();
    await wait(200);
    await shot("create-triangle-double");
    await button(dlg, "도판에 적용");
    await dlg.waitFor({state: "hidden"});
    await button(page, "도판 AI 닫기");
    const doc = await json();
    const [a, , b] = doc.marks;
    assert.equal(a.type, "mathDiagram");
    assert.match(a.dsl, /MidPoint\(B, C\)/);
    assert.match(a.dsl, /mathrm\{M\}/);
    assert.match(b.dsl, /AngleBisector\(/);
    assert.match(b.dsl, /mathrm\{D\}/);
    assert(b.x > a.x + a.width);
  },
  async creationScience({page, shot, json, wait}) {
    await start(page);
    await button(page, "창작 도구 열기");
    const dlg = page.locator(".creation-dialog");
    const search = field(dlg, "창작 도구 검색");
    await search.fill("렌즈");
    await search.press("Enter");
    await selectChoice(field(dlg, "보이는 내용"), "setup");
    await field(dlg, "물체 거리").fill("20");
    await dlg.locator('.creation-view[data-stale="false"] img').waitFor();
    await wait(160);
    await shot("create-science-setup");
    await button(dlg, "도판에 적용");
    await dlg.waitFor({state: "hidden"});
    await button(page, "도판 AI 닫기");
    const [m] = (await json()).marks;
    assert.equal(m.type, "opticalBench");
    assert.equal(m.construction.showImage, false);
    assert.equal(m.construction.showRays, false);
    assert.equal(m.parts.length, 2);
  },
  async creationLocal({page, shot, wait, json}) {
    await start(page);
    const log = await service(page, () => done);
    await button(page, "창작 도구 열기");
    const dlg = page.locator(".creation-dialog");
    await dlg.locator('.creation-view[aria-busy="false"] img').waitFor();
    await wait(180);
    await shot("create-toolbox");
    await dlg.getByText("시간에 따른 운동 그래프", {exact: true}).first().click();
    const data = field(page, "시간(s), 측정값");
    await data.fill("0,0\n2,3\n2,5");
    await dlg.getByRole("alert").waitFor();
    assert(await connected(page, "도판에 적용").isDisabled());
    await data.fill("0\t0\n2\t4\n5\t1");
    await button(page, "그림 복제");
    await data.fill("0,2\n4,2\n6,-3");
    await button(page, "그림 앞으로");
    await button(page, "조건 변경 취소");
    await dlg.locator('.creation-view[data-stale="false"] img').waitFor();
    await wait(220);
    await shot("create-motion-compare");
    await button(page, "도판에 적용");
    await dlg.waitFor({state: "hidden"});
    await button(page, "도판 AI 닫기");
    const [first, left, second, right] = (await json()).marks;
    assert.equal(first.type, "signalPlot");
    assert.equal(first.series[0].knots[2].y, 1);
    assert.equal(second.series[0].knots[2].y, -3);
    assert.equal(first.xAxis.unit, second.xAxis.unit);
    assert.equal(first.yAxis.unit, second.yAxis.unit);
    assert.equal(left.encode.update.text.value, "(가)");
    assert.equal(right.encode.update.text.value, "(나)");
    assert.equal(log.length, 0);
  },
  async creationPhone({page, shot, wait}) {
    await page.setViewportSize({width: 390, height: 844});
    await start(page);
    await button(page, "창작 도구 열기");
    const dlg = page.locator(".creation-dialog");
    await button(dlg, "도구");
    await button(dlg, "사탐");
    await dlg.getByText("수요와 공급의 균형", {exact: true}).first().click();
    await dlg.locator('.creation-view[data-stale="false"] img').waitFor();
    await wait(250);
    await shot("creation-phone");
    assert(await dlg.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await button(dlg, "AI에 조건 넣기");
    const request = await textArea(page).inputValue();
    assert.match(request, /수요.*공급/);
    await page.locator(".creation-tag button").first().click();
    await dlg.getByRole("heading", {name: "수요와 공급의 균형"}).waitFor();
    await button(dlg, "AI에 조건 넣기");
    assert.equal(await textArea(page).inputValue(), request);
  },
  async aiCreation({page, shot, json}) {
    const log = await service(page, (i, r) => {
      if (i) return done;
      const line = r.words.split("\n").find((s) => s.startsWith("tokens → "));
      return line ? JSON.parse(line.split(" → ")[1]) : done;
    });
    await start(page);
    await configure(page, {reviews: 1, examples: 2, output: "structured"});
    await button(page, "창작 도구 열기");
    await button(page, "AI에 조건 넣기");
    await page.locator(".creation-dialog").waitFor({state: "hidden"});
    assert.match(await textArea(page).inputValue(), /공 주머니/);
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 2);
    assert.equal(log[0].payload.response_format.json_schema.name, "figure_composition");
    assert(!log[0].words.includes("Editable JSON or excerpt"));
    assert(log[0].words.includes("tokens → "));
    assert(!log[1].words.includes("tokens → "));
    await page.getByText("조건 수정 · 그림 1개", {exact: true}).waitFor();
    await shot("creation-ai");
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const [m] = (await json()).marks;
    assert.equal(m.type, "probabilityKit");
    assert.equal(m.items.length, 5);
    assert.equal(m.items[3].shade, "gray");
  },
  async aiHyperwar({page, shot, json}) {
    const log = await service(page, (i, r) => {
      if (i)
        return {
          patch: [replace("/marks/0/pins/0/label", "(가)")],
          summary: "핀란드 대신 (가)로 표시했습니다.",
          done: true,
        };
      const row = r.words.split("\n").find((line) => line.startsWith("환핀대전 → "));
      return row ? JSON.parse(row.split(" → ")[1]) : done;
    });
    await start(page);
    await configure(page, {reviews: 0, examples: 0});
    await type(page, "환핀대전 유머 이미지를 평가원 양식으로 그려 줘");
    await received(page);
    assert(log[0].words.includes("fiction-finno-korean"));
    assert(log[0].payload.messages[0].content.includes("fictional date"));
    await page.getByText("가상 지도 · 환핀대전", {exact: true}).waitFor();
    await shot("ai-finno-korean");
    await button(page, "적용");
    await type(page, "핀란드 제국만 (가)로 바꿔 줘");
    await received(page);
    assert.equal(log.length, 2);
    assert(!log[1].words.includes("환핀대전 → "));
    assert(log[1].words.includes("/marks/0/pins/0/label"));
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const {marks} = await json();
    assert.equal(marks[0].type, "worldMap");
    assert.deepEqual(
      marks[0].pins.map((p) => p.label),
      ["(가)", "한국 제국"],
    );
    assert.equal(marks[0].zones.length, 2);
    assert.match(marks[2].encode.update.text.value, /가상 설정/);
  },
  async aiDivisionBorder({page, wait, shot, json}) {
    const loaded = [];
    page.on("request", (r) => {
      if (/\/(north-america|south-america|europe|oceania|asia)-/.test(r.url())) loaded.push(r.url());
    });
    let before;
    const log = await service(page, (i, call) => {
      if (i === 0) {
        before = loaded.length;
        // Use the actual suggestion carried in the cold-start prompt.
        const row = call.words.split("\n").find((line) => line.startsWith("worldMap → "));
        if (!row) return done;
        return JSON.parse(row.split(" → ")[1]);
      }
      return {
        summary: "경계 굵기만 고쳤습니다.",
        patch: [replace("/marks/0/divisions/borderOverrides/0/strokeWidth", 1.8)],
        done: true,
      };
    });
    await start(page);
    await configure(page, {reviews: 0, examples: 0});
    await type(page, "미국 주별 지도에서 캘리포니아와 네바다 사이 경계를 굵은 빨간 일점쇄선으로 그려 줘");
    await received(page);
    assert.equal(before, 0);
    assert.equal(log.length, 1);
    assert(log[0].words.includes('"ids":["US-CA","US-NV"]'));
    await button(page, "적용");
    await wait(400);
    assert.equal(loaded.length, 1);
    assert(loaded[0].includes("north-america-"));
    await type(page, "현재 지도에서 네바다와 캘리포니아 사이 경계선의 굵기만 1.8로 바꿔 줘");
    await received(page);
    assert.equal(log.length, 2);
    assert(log[1].words.includes("/marks/0/divisions/borderOverrides"));
    assert(log[1].words.includes('["US-CA/US-NV",0]'));
    await shot("map-edge-ai");
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    await page.locator('.drawing [stroke="#b8262d"]').first().waitFor();
    const [m] = (await json()).marks;
    assert.equal(m.divisions.borderOverrides.length, 1);
    assert.equal(m.divisions.borderOverrides[0].strokeWidth, 1.8);
    assert.equal(m.divisions.borderOverrides[0].dash.length, 4);
  },
  async aiZone({page,wait,shot,json}) {
    const zone={clip:"land",mode:"straight",pattern:{kind:"hatch",spacing:6,angle:45,size:1},
      vertices:[{lon:15,lat:22},{lon:23,lat:22},{lon:23,lat:14},{lon:15,lat:14}]};
    const log=await service(page,i=>[
      {summary:"빗금 영역을 만들었습니다.",patch:[add({preset:"worldMap",set:{
        scale:4,centralMeridian:19,equator:186,projection:"equirectangular",borders:false,zones:[zone]
      }})]},
      {summary:"선택한 꼭짓점의 위도만 바꿨습니다.",patch:[replace("/marks/0/zones/0/vertices/1/lat",26)],done:true},
    ][i]??done);
    await start(page);
    await configure(page,{reviews:0,examples:2});
    await type(page,"세계사 아프리카 지배 영역 지도처럼 빗금으로 표시해 줘. 경도, 위도 순 (15,22), (23,22), (23,14), (15,14) 직선으로 연결");
    await received(page);
    assert(log[0].words.includes("2024-JUN-segyesa-Q19-F01"));
    assert(log[0].words.includes('"zones":[{"vertices":[{"lon":15,"lat":22}'));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(350);
    const path=connected(page,"영역 1 경계").locator(".part-hit");
    const p=await path.evaluate(el=>{
      const pt=el.getPointAtLength(el.getTotalLength()*.63).matrixTransform(el.getScreenCTM());
      return [pt.x,pt.y];
    });
    await page.mouse.click(...p);
    await connected(page,"영역 1 꼭짓점 2").locator(".handle-target").click();
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await type(page,"선택한 영역의 꼭짓점만 북위 26도로 옮겨 줘");
    await received(page);
    assert.equal(log.length,2);
    assert(log[1].words.includes('"path":"/marks/0/zones/0/vertices/1"'));
    assert(log[1].words.includes('"vertexCount":4'));
    assert(log[1].words.includes('"vertex":{"lon":23,"lat":22}'));
    assert(log[1].images.length>=2);
    await shot("zone-ai");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const [m]=(await json()).marks;
    assert.deepEqual(m.zones,[{...zone,vertices:zone.vertices.with(1,{lon:23,lat:26})}]);
  },
  async aiRoad({page,wait,shot,json}) {
    const route={from:0,to:1,track:"double",mode:"curve",strokeWidth:4.2,via:[{lon:127.1,lat:37.1},{lon:127.95,lat:37.33},{lon:128.45,lat:37.6}]};
    const pins=[{lon:126.7,lat:37.44},{lon:128.9,lat:37.76}].map(p=>({...p,routeAnchor:true,label:"",symbol:"none"}));
    const log=await service(page,i=>[
      {summary:"세 경유점이 있는 이중선을 그렸습니다.",patch:[add({preset:"koreaMap",set:{pins,routes:[route]}})]},
      {summary:"선택한 경유점만 북쪽으로 옮겼습니다.",patch:[replace("/marks/0/routes/0/via/1/lat",37.6)],done:true},
    ][i]??done);
    await start(page);
    await configure(page,{reviews:0,examples:2});
    await type(page,"한국 지도에 인천에서 원주를 거쳐 강릉까지 영동 고속 국도를 이중선으로 그려 줘");
    await received(page);
    assert(log[0].words.includes('"track":"double"'));
    assert(log[0].words.includes('"via"'));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(340);
    const line=connected(page,"노선 1 경로").locator(".part-hit");
    const p=await line.evaluate(el=>{
      const p=el.getPointAtLength(el.getTotalLength()*.5).matrixTransform(el.getScreenCTM());
      return [p.x,p.y];
    });
    await page.mouse.click(...p);
    await connected(page,"노선 1 경유점 2").click();
    await wait(200);
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await type(page,"선택한 노선의 경유점만 북위 37.6도로 옮겨 줘");
    await received(page);
    assert.equal(log.length,2);
    assert(log[1].words.includes('"path":"/marks/0/routes/0/via/1"'));
    assert(log[1].words.includes('"viaCount":3'));
    assert(log[1].words.includes('"site":{"lon":127.95'));
    assert(log[1].images.length>=2);
    await shot("road-ai");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const [m]=(await json()).marks;
    assert.deepEqual(m.pins,pins);
    assert.deepEqual(m.routes,[{...route,via:route.via.with(1,{lon:127.95,lat:37.6})}]);
  },
  async aiRouteStrip({page,wait,shot,json}){
    const log=await service(page,i=>[
      {summary:"나들목과 휴게소를 지나는 세 경로입니다.",patch:[add({preset:"compareRoutes"})]},
      {summary:"선택한 경유지까지의 거리를 고쳤습니다.",patch:[replace("/marks/0/rows/1/stops/2/distance/text","12 km")],done:true}
    ][i] ?? done)
    await start(page)
    await configure(page,{reviews:0,examples:2})
    await type(page,"고속 도로로 이동하는 세 경로 비교, 나들목과 휴게소 사이의 구간별 거리를 그려 줘")
    await received(page)
    assert(log[0].words.includes("compareRoutes →"))
    await button(page,"적용")
    await button(page,"도판 AI 닫기")
    await wait(280)
    await page.getByRole("button",{name:"경로 2 경유지 2",exact:true}).locator(".handle-target").click()
    await wait()
    await page.keyboard.press("Control+k")
    await page.locator(".ai-context-chip img").waitFor()
    await type(page,"선택한 경유지에 도착하는 구간의 거리만 12 km로 변경해 줘")
    await received(page)
    assert.equal(log.length,2)
    assert(log[1].words.includes('"path":"/marks/0/rows/1/stops/2"'))
    assert(log[1].words.includes("distance/text"))
    assert.equal(log[1].images.length,2)
    await shot("strip-ai")
    await button(page,"적용")
    await button(page,"도판 AI 닫기")
    const [m]=(await json()).marks
    assert.equal(m.rows[1].stops[2].distance.text,"12 km")
    assert.equal(m.rows[0].stops[2].distance.text,"39 km")
  },
  async aiProfile({page, wait, shot, json}) {
    const log = await service(page, i => [
      {summary:"두 산을 넘는 바람을 그렸습니다.",patch:[add({preset:"profileLevels"})]},
      {summary:"선택한 바람의 간격을 넓혔습니다.",patch:[replace("/marks/0/points/0/arrows/1/gap",18)],done:true}
    ][i] ?? done);
    await start(page);
    await configure(page,{reviews:0,examples:2});
    await type(page,"산을 넘는 바람과 골짜기가 있는 지형 단면에 고도선 h, 2h, 3h를 그려 줘");
    await received(page);
    assert(log[0].words.includes("profileLevels →"));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(280);
    const wind=page.locator(".pf-hit.pf-wind");
    await wind.nth(1).waitFor();
    const n=await wind.count();
    const q=await wind.nth(1).evaluate(el=>{
      const p=el.getPointAtLength(el.getTotalLength()*.5).matrixTransform(el.getScreenCTM());
      return [p.x,p.y];
    });
    await page.mouse.click(...q);
    await wait();
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await type(page,"선택한 바람만 지표와의 간격을 18로 넓혀 줘");
    await received(page);
    assert.equal(log.length,2);
    assert(log[1].words.includes('"path":"/marks/0/points/0/arrows/1"'));
    assert(log[1].words.includes('"automatic":true'));
    assert.equal(log[1].images.length,2);
    await shot("profile-ai");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const [m]=(await json()).marks;
    assert.equal(m.points[0].arrows[1].gap,18);
    assert.equal(m.points[0].arrows[0].gap,undefined);
    assert.equal(m.points[1].arrows,undefined);
    assert.equal(await wind.count(),n);
  },
  async aiTerrain({page, shot, json, h, tap}) {
    const area={id:"A",x:91,y:149,rx:18,ry:30,label:{text:"A",dx:40,dy:-33}};
    const log=await service(page,i=>[
      {summary:"아부오름과 점선 구역을 그렸습니다.",patch:[add({preset:"terrain.abu",set:{areas:[area]}})]},
      {summary:"선택한 구역을 옮겼습니다.",patch:[replace("/marks/0/areas/0/x",115)],done:true}
    ][i]??done);
    await start(page);
    await configure(page,{reviews:0,examples:1});
    await type(page,"제주 아부오름 등고선 지도를 그리고 점선 구역 A 한 곳을 표시해 줘");
    await received(page);
    assert.equal(log.length,1);
    assert(log[0].words.includes("Source example 2027-SEP-hangukji-Q12-F01"));
    assert(log[0].words.includes("terrain.abu →"));
    assert(log[0].words.includes("81 rows x 98 columns"));
    await shot("iso-ai-terrain");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const [m]=(await json()).marks;
    assert(m.lines.length>4&&m.grid.geo.credit.includes("Copernicus"));
    await tap(h("A 비교 구역 이름표"));
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await type(page,"이 구역만 오른쪽으로 옮겨 줘");
    await received(page);
    assert.equal(log.length,2);
    assert(log[1].words.includes('"path":"/marks/0/areas/0"'));
    assert(log[1].words.includes("/marks/0/areas/0/x = 91"));
    assert(!log[1].words.includes(JSON.stringify(m.grid.values[0].slice(0,6)).slice(1,-1)));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const [next]=(await json()).marks;
    assert.equal(next.areas[0].x,115);
    assert.deepEqual(next.grid,m.grid);
    assert.deepEqual(next.lines,m.lines);
    await shot("iso-ai-edited");
  },
  async aiMath({page, wait, shot, json}){
    await page.goto("https://figure.test/");
    const replaceSheet = value=>replace("/marks/0/dsl",value);
    const log=await service(page,i=>[
      {summary:"수선이 있는 삼각형을 그렸습니다.",patch:[add({preset:"mathTriangle",set:{dsl:{points:{A:[-0.5,4]},labels:{H:"D"}}}})]},
      {summary:"수선의 발을 조금 더 띄웠습니다.",patch:[replaceSheet({style:{H:{labelDistance:20}}})],done:true},
      {summary:"A를 오른쪽으로 옮겼습니다.",patch:[replaceSheet({points:{A:[0.5,4]}})],done:true}
    ][i]??done);
    await page.getByRole("button",{name:"수학 작도",exact:true}).click();
    const modal=page.locator(".ms-dialog");
    await modal.locator(".ms-ai").click();
    await page.locator(".ai-panel").waitFor();
    await page.getByRole("button",{name:"삼각형과 수선",exact:true}).waitFor();
    await configure(page,{reviews:1,examples:0});
    await type(page,"삼각형 ABC를 그리고 수선의 발 D를 표시해 줘.");
    await received(page);
    assert.equal(log.length,2);
    assert(log[0].words.includes("mathTriangle →"));
    assert(log[0].words.includes("KICEDraw."));
    assert(log[1].words.includes("/marks/0/dsl"));
    assert(log[1].words.includes("Projection(A onto B -> C)"));
    assert.notEqual(log[1].images[0],log[0].images[0]);
    await shot("ai-math-review");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const first=(await json()).marks[0];
    assert.equal(first.type,"mathDiagram");
    assert.match(first.dsl,/labelDistance=20/);
    await page.locator(".mc-inspector .mc-primary").click();
    await modal.locator('[data-mid="A"][data-part="point"]').click();
    await modal.locator(".ms-ai").click();
    await page.locator(".ai-context-chip img").waitFor();
    await shot("ai-math-selected");
    await type(page,"이 점을 오른쪽으로 1만큼 옮겨 줘");
    await received(page);
    assert.equal(log.length,3);
    assert(log[2].words.includes('"mathObjectIds":["A"]'));
    assert(log[2].words.includes("Only edit within these layers: /marks/0"));
    assert(log[2].images.length===2);
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait();
    assert.equal((await json()).marks[0].dsl,first.dsl.replace("FreePoint(-0.5, 4)","FreePoint(0.5, 4)"));
  },
  async aiMathRelations({page,wait,shot,json}){
    await start(page);
    const recipe={
      axes:false, points:{A:[-2,-1],B:[2,-1],C:[-2,1],D:[1,1]},
      rows:["AB: Segment(A -> B)","CD: Segment(C -> D)","M: MidPoint(A, B)"],
      labels:{A:"A",B:"B",C:"C",D:"D",M:"M"},
      relations:[{kind:"EqualLength",points:["A","B","C","D"]}]
    };
    const update=value=>replace("/marks/0/dsl",value);
    const log=await service(page,i=>[
      {summary:"두 선분의 길이를 같게 맞췄습니다.",patch:[add({preset:"mathAxes",set:{dsl:recipe}})]},
      {summary:"CD를 AB의 절반으로 맞췄습니다.",patch:[update({relations:[{id:"rule",kind:"RatioLength",ratio:[2,1]}]})],done:true},
      {summary:"C를 중심으로 D를 옮겼습니다.",patch:[update({controls:{D:{"D.bearing":45}}})],done:true},
      {summary:"AB의 중점 M을 기준으로 길이를 맞췄습니다.",patch:[update({relations:[{id:"rule",kind:"EqualLength",points:["A","M","C","D"]}]})],done:true},
      {summary:"CD를 수평으로 돌렸습니다.",patch:[update({controls:{D:{"D.bearing":0}}})],done:true},
      {summary:"현재 위치에서 조건을 풀었습니다.",patch:[update({releaseRelations:["rule"]})],done:true}
    ][i]??done);
    const apply=async()=>{
      await button(page,"적용");
      await button(page,"도판 AI 닫기");
      await wait(340);
      return (await json()).marks[0].dsl;
    };
    await configure(page,{reviews:1,examples:0});
    await type(page,"수학 작도에서 두 선분 AB와 CD를 같은 길이로 그린 후 그림을 확인해서 길이비를 2:1로 바꿔 줘.");
    await received(page);
    assert.equal(log.length,2);
    assert(log[0].words.includes('"relations":['));
    assert(log[1].words.includes("rule: EqualLength(A, B, C, D)"));
    assert(log[1].words.includes("D: FreePoint(2, 1)"));
    assert.notEqual(log[0].images[0],log[1].images[0]);
    await shot("ai-math-relations-review");
    const created=await apply();
    assert.match(created,/D: FreePoint\(0, 1\)/);
    assert.match(created,/rule: RatioLength\(A, B, C, D, n=2, m=1\)/);
    const h=id=>page.locator('.mc-direct [data-part="point"][data-mid="'+id+'"]');
    const select=async(id)=>{
      if(!await h(id).isVisible())await page.getByRole("button",{name:/수학 작도.*mathDiagram/}).first().click();
      await h(id).click();
      await wait(200);
      await page.keyboard.press("Control+k");
      await page.locator(".ai-context-chip img").waitFor();
    };
    await select("D");
    await button(page,"선택 영역 미리보기");
    await page.locator(".ai-grip-details").getByText("AB ∶ CD = 2 ∶ 1",{exact:true}).waitFor();
    await wait(210);
    await shot("ai-math-relations-context");
    await page.keyboard.press("Escape");
    await page.locator(".ai-grip-details").waitFor({state:"hidden"});
    await type(page,"선택한 D를 C 중심 방향각 45도로 옮겨 줘");
    await received(page);
    assert.equal(log.length,3);
    assert(log[2].words.includes('"target":"D"') && log[2].words.includes('"D.bearing"'));
    const turned=await apply();
    assert.match(turned,/D: FreePoint\(-0\.58578.+, 2\.4142/);
    await select("D");
    await type(page,"D에 적용한 길이비를 바꿔서 CD와 AM을 같은 길이로 맞춰 줘");
    await received(page);
    const linked=await apply();
    assert.match(linked,/rule: EqualLength\(A, M, C, D\)/);
    await select("D");
    await type(page,"선택한 점의 방향각을 0도로 바꿔 줘");
    await received(page);
    assert(log[4].words.includes('"D.bearing"'));
    const flat=await apply();
    assert.match(flat,/D: FreePoint\(0, 1\)/);
    await select("D");
    await type(page,"이 점의 조건을 해제해 줘.");
    await received(page);
    assert.equal(log.length,6);
    assert(log[5].words.includes('"releaseRelations":["rule"]'));
    const released=await apply();
    assert.equal(released,flat.replace("---constraints---\nrule: EqualLength(A, M, C, D)\n",""));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(290);
    assert.equal((await json()).marks[0].dsl,flat);
  },
  async aiMathFromBlank({page,shot,json,drag,wait}) {
    await start(page);
    const element=(id)=>page.locator('.mc-direct [data-mid="'+id+'"][data-part="point"]');
    const recipe={
      axes:false,points:{B:[-2,-1],C:[2,-1]},
      variables:{h:{value:1.5,title:"높이",min:0,max:2.5,step:0.05}},
      rows:["A: FreePoint(0, ${h})","AB: Segment(A -> B)","BC: Segment(B -> C)","CA: Segment(C -> A)","G: Centroid(A, B, C)"],
      labels:{A:"A",B:"B",C:"C",G:"G"},
      links:[{points:["B","C"],axis:"y"}],
      drag:{A:["h"],G:["B.y","C.y"]}
    };
    const log=await service(page,i=>[
      {summary:"높이와 밑변을 각각 움직일 수 있는 삼각형입니다.",patch:[add({preset:"mathAxes",set:{dsl:recipe}})]},
      done,
      {summary:"B와 C의 세로 위치를 따로 조절할 수 있습니다.",patch:[replace("/marks/0/dsl",{unlink:["shiftY"]})],done:true}
    ][i]??done);
    await configure(page,{reviews:1,examples:0});
    await type(page,"수학 작도에서 삼각형 ABC를 만들고, A는 높이 슬라이더로, 무게중심 G를 드래그하면 밑변의 양 끝이 세로로 함께 움직이게 해 줘");
    await received(page);
    assert.equal(log.length,2);
    assert(log[0].words.includes('"variables":{'));
    assert(log[0].words.includes('"links":['));
    assert(log[0].words.includes('"drag":{'));
    assert(log[1].words.includes("# slider h: 0, 2.5, 0.05"));
    assert.notEqual(log[0].images[0],log[1].images[0]);
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(360);
    const initial=(await json()).marks[0].dsl;
    assert.match(initial,/# drag G: \[@shiftY\]/);
    assert.match(initial,/# drag A: \[@h\]/);
    if (!(await element("G").isVisible())) await page.getByRole("button",{name:/수학 작도.*mathDiagram/}).first().click();
    await element("G").waitFor();
    await drag(element("G"),21,-11);
    await wait(450);
    const changed=(await json()).marks[0].dsl;
    assert.notEqual(changed,initial);
    assert.equal(changed.replace(/^@let: shiftY = .+$/m,"@let: shiftY = 0"),initial);
    await element("B").click();
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await button(page,"선택 영역 미리보기");
    await page.locator(".ai-grip-details").getByText(/Y 연결/).waitFor();
    await wait(290);
    await shot("ai-math-linked-axis");
    await page.keyboard.press("Escape");
    await page.locator(".ai-grip-details").waitFor({state:"hidden"});
    await type(page,"선택한 B의 좌표 연결 해제");
    await received(page);
    assert.equal(log.length,3);
    assert(log[2].words.includes('"linkedAxes":{"shiftY":{"axis":"y","points":["B","C"]}}'));
    assert(log[2].words.includes('"unlink":["shiftY"]'));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(340);
    assert.doesNotMatch((await json()).marks[0].dsl,/shiftY/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(300);
    assert.equal((await json()).marks[0].dsl,changed);
  },
  async aiMathHold({page, shot, json, wait}) {
    await page.goto("https://figure.test/?math=mathCentroid");
    await page.locator('.mc-direct [data-mid="M"][data-part="point"]').click();
    const before = (await json()).marks[0].dsl;
    const recipe = {hold:{M:["G"]}, move:{M:{dx:0.2}}};
    const log = await service(page, i => i ? done : {
      summary:"중점 M을 오른쪽으로 0.2 옮기고 무게중심 G의 위치를 유지했습니다.",
      patch:[replace("/marks/0/dsl",recipe)],
    });
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await configure(page,{reviews:1,examples:0});
    await type(page,"무게중심 G는 제자리에 고정하고 중점 M을 오른쪽으로 0.2 옮겨 줘");
    await received(page);
    assert.equal(log.length,2);
    const [m] = mathGrips(log[0].words), [after] = mathGrips(log[1].words);
    assert.equal(m.id, "M");
    assert.deepEqual(m.world,[0.4,0]);
    assert(log[0].words.includes('"hold":{"M":["G"]}'));
    assert(log[0].words.includes('"move":{"M":{"dx":0.2}}'));
    assert.deepEqual(after.held,["G"]);
    assert.equal(after.degrees,2);
    assert.deepEqual(after.world,[0.6,0]);
    assert.equal(after.inputs,undefined);
    assert.notEqual(log[0].images[1],log[1].images[1]);
    await shot("ai-math-hold");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(300);
    const next = (await json()).marks[0].dsl;
    assert.match(next, /# hold M: G\nM: MidPoint\(B, C\)/);
    assert.match(next, /A: FreePoint\(-1\.3, 4\.3\)/);
    assert.match(next, /B: FreePoint\(-3\.4, 0\)/);
    assert.match(next, /C: FreePoint\(4\.6, 0\)/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.equal((await json()).marks[0].dsl,before);
  },
  async aiMathAttach({page,shot,json,wait}) {
    await page.goto("https://figure.test/");
    const dsl = readFileSync("test/math/fixtures/snap-axes.kicedraw", "utf8").replace("FreePoint(-1.8, 2.1)", "FreePoint(2, 0)");
    await page.getByLabel("JSON 파일 열기").setInputFiles({
      name: "절편.kicedraw", mimeType: "text/plain", buffer: Buffer.from(dsl),
    });
    const point = page.locator('.mc-direct [data-mid="P"][data-part="point"]');
    await point.click();
    const before = (await json()).marks[0].dsl;
    const action = {attach:{P:1}};
    const log = await service(page, i => i%2 ? done : {
      summary:i ? "현재 위치에서 자유점으로 바꿨습니다." : "P가 절편을 따라갑니다.",
      patch:[replace("/marks/0/dsl",action)]
    });
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await configure(page,{reviews:1,examples:0});
    await type(page,"선택한 자유점 P를 포물선과 t축의 교점에 연결해 줘");
    await received(page);
    assert.equal(log.length,2);
    assert.match(log[0].words,/1=intersection f × t축/);
    assert(!log[0].words.includes("@axis:x"));
    assert(log[0].words.includes(JSON.stringify(action)));
    assert(!log[1].words.includes("1=intersection f × t축"));
    await shot("ai-attach-accepted");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(420);
    const linked = (await json()).marks[0].dsl;
    assert.match(linked,/P: Intersect\(f, Axis\(x\), index=1\)/);
    await point.click();
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await type(page,"선택한 점의 연결을 풀어 자유점으로 바꿔 줘");
    await received(page);
    assert.equal(log.length,4);
    assert.match(log[2].words,/1=detach/);
    assert(!log[3].words.includes("1=detach"));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(410);
    assert.equal((await json()).marks[0].dsl,before);
  },
  async aiMathBranch({page, shot, json, wait}) {
    await page.goto("https://figure.test/?figure=2024-JUN-math_common-Q10-F01");
    await page.locator('.mc-direct [data-mid="P"][data-part="point"]').click();
    const before=(await json()).marks[0].dsl;
    const result={locations:{P:{number:3,swap:"Q"}}};
    const log=await service(page,i=>i?done:{summary:"P와 Q의 위치를 맞바꿨습니다.",patch:[replace("/marks/0/dsl",result)]});
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await button(page,"선택 영역 미리보기");
    const details=page.locator(".ai-grip-details");
    await details.getByText("Q와 맞바꿈").waitFor();
    assert.match(await details.locator('[data-current="true"]').innerText(),/교점 2번/);
    await wait(300);
    await shot("ai-math-locations");
    await page.keyboard.press("Escape");
    await details.waitFor({state:"hidden"});
    await configure(page,{reviews:1,examples:0});
    await type(page,"P를 세 번째 교점으로 옮기고 Q와 맞바꿔 줘");
    await received(page);
    assert.equal(log.length,2);
    const [p]=mathGrips(log[0].words), [after]=mathGrips(log[1].words);
    assert.equal(p.id,"P");
    assert.equal(p.location.current,2);
    assert.equal(p.location.options[2].swap,"Q");
    assert.deepEqual(p.location.options[2].world,[3,0]);
    assert(log[0].words.includes(JSON.stringify(result)));
    assert.equal(after.location.current,3);
    assert.equal(after.location.options[1].swap,"Q");
    assert.deepEqual(after.world,[3,0]);
    assert(!log[1].words.includes(JSON.stringify(result)));
    assert.notEqual(log[0].images[1],log[1].images[1]);
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(350);
    const changed=(await json()).marks[0].dsl;
    assert.match(changed,/P: Intersect\(.+index=2\)/);
    assert.match(changed,/Q: Intersect\(.+index=1\)/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(320);
    assert.equal((await json()).marks[0].dsl,before);
  },
  async aiMathControls({page, shot, json, wait}) {
    await page.goto("https://figure.test/?math=mathArea");
    await page.locator(".mc-direct").waitFor();
    const prior=(await json()).marks[0].dsl;
    const result={controls:{Q:{slope:0.75}}};
    const log=await service(page,()=>({summary:"직선의 기울기를 바꿨습니다.",patch:[replace("/marks/0/dsl",result)],done:true}));
    const direct=page.locator(".mc-direct");
    await direct.locator('[data-mid="Q"][data-part="point"]').click({button:"right"});
    await page.getByRole("menuitem",{name:"직선의 기울기만",exact:true}).click();
    await direct.locator('[data-motion-locus="sampled"]').first().waitFor();
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    assert.match(await page.locator(".ai-context-chip").innerText(),/Q · 직선의 기울기 0\.5/);
    await button(page,"선택 영역 미리보기");
    const details=page.locator(".ai-grip-details");
    await details.waitFor();
    assert.match(await details.innerText(),/Q \(3\.5, 1\.75\)/);
    assert(!(await details.innerText()).includes("포물선"));
    await wait(310);
    await shot("ai-math-grip");
    await page.keyboard.press("Escape");
    await details.waitFor({state:"hidden"});
    await configure(page,{reviews:1,examples:0});
    await page.getByTitle("선택한 레이어만 수정하도록 제한").click();
    await type(page,"선택한 교점을 직선의 기울기만 0.75로 바꿔 옮겨 줘");
    await received(page);
    assert.equal(log.length,1);
    const request=log[0].words;
    const [q]=mathGrips(request);
    assert.equal(q.kind,"Intersect");
    assert.deepEqual(q.world,[3.5,1.75]);
    assert.deepEqual(Object.keys(q.inputs),["slope"]);
    assert.equal(q.inputs.slope.value,0.5);
    assert(request.includes('"controls":{"Q":{"slope":'));
    assert(request.includes("Only edit within these layers: /marks/0"));
    await shot("ai-math-grip-proposal");
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    await wait(300);
    assert.equal((await json()).marks[0].dsl,prior.replace("@let: slope = 0.5","@let: slope = 0.75"));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(280);
    assert.equal((await json()).marks[0].dsl,prior);
  },
  async aiMathExam({page, json, shot}){
    const id="2028-SAMPLE-math_sample-Q17-F01";
    const log=await service(page,()=>({base:id,patch:[replace("/marks/0/dsl",{parameters:{a:1.9}})],done:true}));
    await start(page);
    await configure(page,{reviews:1,examples:2});
    await type(page,"2028학년도 수능 예비문항 수학 17번과 같은 작도에서 a만 1.9로 변경해 줘.");
    await received(page);
    assert.equal(log.length,1);
    assert(log[0].words.includes("Source example "+id));
    assert(log[0].words.includes("KICEDraw."));
    assert(log[0].words.includes('"base":"'+id+'"'));
    await button(page,"적용");
    await button(page,"도판 AI 닫기");
    const m=(await json()).marks[0];
    assert.match(m.dsl,/@let: a = 1\.9/);
    assert(m.dsl.includes("PointOnPath(f"));
    await shot("ai-math-exam");
  },
  async illustrationSelection({page, attr, click, wait, shot, json}) {
    const rect = (x, fill) => ({
      type: "rect",
      encode: {update: {x: {value: x}, y: {value: 102}, width: {value: 62}, height: {value: 58}, fill: {value: fill}}},
    });
    const doc = {
      figureVersion: 1,
      page: {width: 520, height: 265},
      marks: [rect(80, "black"), rect(200, "#ff2200"), rect(321, "black")],
    };
    await attr("JSON 편집").click();
    await page.locator("textarea.code").fill(JSON.stringify(doc));
    await click("적용");
    await wait(300);
    const row = (i) => page.locator('.layer[data-layer-id="' + i + '"] .name');
    await row(0).click();
    await row(2).click({modifiers: ["Control"]});
    await row(0).click({button: "right"});
    await page.getByRole("menuitem", {name: "선택 영역으로 삽화 만들기"}).click();
    const modal = page.locator(".art-studio");
    const picture = modal.getByAltText("다시 그릴 참고 이미지");
    await picture.waitFor();
    await wait(200);
    await shot("illustration-selection");
    const url = await picture.getAttribute("src");
    const counts = await picture.evaluate(async (img) => {
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const p = ctx.getImageData(0, 0, c.width, c.height).data;
      let color = 0,
        left = 0,
        right = 0;
      for (let i = 0; i < p.length; i += 4) {
        if (Math.abs(p[i] - p[i + 2]) > 15) color++;
        if (p[i] < 32) {
          if ((i / 4) % c.width < c.width / 2) left++;
          else right++;
        }
      }
      return {color, left, right, width: c.width, height: c.height};
    });
    assert.equal(counts.color, 0, JSON.stringify(counts));
    assert.ok(counts.left > 5000 && counts.right > 5000 && counts.width > counts.height * 3, JSON.stringify(counts));
    await button(modal, "삽화 닫기");
    await modal.waitFor({state: "hidden"});
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await button(page.locator(".ai-panel"), "평가원 삽화 생성·주석");
    await button(modal, "선택 영역");
    await picture.waitFor();
    assert.equal(await picture.getAttribute("src"), url);
    await button(modal, "복사본에 주석 달기");
    await modal.locator(".ink-board image").waitFor();
    await button(modal, "삽화 넣기");
    await page.locator(".drawing image").waitFor();
    await button(page, "도판 AI 닫기");
    const saved = await json();
    assert.equal(saved.marks.length, 4);
    assert.deepEqual(saved.marks.slice(0, 3), doc.marks);
    assert.equal(saved.marks[3].type, "bitmapPlate");
    assert.ok(saved.marks[3].width > 3 * saved.marks[3].height);
  },
  async annotationDraft({page, wait, shot, json}) {
    await page.goto("https://figure.test/?new");
    const log = await service(page, () => ({
      notes: [
        {kind: "leader", text: "A", x: 149, y: 427, x2: 120, y2: 153},
        {kind: "line", text: "", x: 200, y: 635, x2: 853, y2: 635},
        {kind: "point", text: "", x: 860, y: 475},
        {kind: "leader", text: "잘못된 제안", x: -130, y: 480, x2: 270, y2: 80},
      ],
    }));
    await page.locator(".start-drawing").getByText("삽화·주석", {exact: true}).click();
    const modal = page.locator(".art-studio");
    await button(modal, "해안 침식 지형");
    const img = modal.locator(".ink-board image");
    await img.waitFor();
    const source = await img.getAttribute("href");
    await button(modal, "AI 주석 초안");
    await button(modal, "도판 AI 연결하기");
    await field(page, "Base URL").fill(target);
    await field(page, "API 키").fill("test-only-fixture");
    await field(page, "모델 이름").fill("vision-1");
    await selectChoice(field(page, "응답 형식"), "structured");
    await button(page, "연결 설정 저장");
    await page.locator(".ai-config").waitFor({state: "hidden"});
    await field(modal, "AI 주석 요청").fill("A에 지시선 한 개, 점선과 점을 표시");
    await shot("note-request");
    await button(modal, "주석 제안받기");
    const boxes = modal.locator(".note-suggestions input");
    await boxes.first().waitFor();
    assert.equal(await boxes.count(), 3);
    assert.equal(log.length, 1);
    assert.equal(log[0].payload.response_format.json_schema.name, "figure_annotations");
    assert.equal(log[0].images.length, 1);
    assert.match(log[0].images[0], /^data:image\/jpeg/);
    assert.doesNotMatch(log[0].words, /marks|해안 침식 지형|잘못된 제안/);
    assert.match(log[0].words, /시 아치/);
    assert.ok(await connected(modal, "삽화 넣기").isDisabled());
    await boxes.last().uncheck();
    assert.equal(await modal.locator(".ink-board .art-note").count(), 6);
    await wait(160);
    await shot("note-review");
    await button(modal, "적용 전 보기");
    assert.equal(await modal.locator(".ink-board .art-note").count(), 4);
    await button(modal, "제안 보기");
    assert.equal(await modal.locator(".ink-board .art-note").count(), 6);
    await button(modal, "선택한 주석 2개 넣기");
    const entries = modal.locator(".ink-entry");
    assert.equal(await entries.count(), 6);
    assert.equal(await img.getAttribute("href"), source);
    await page.keyboard.press("Control+z");
    assert.equal(await entries.count(), 4);
    await page.keyboard.press("Control+Shift+z");
    assert.equal(await entries.count(), 6);
    await modal.locator('[data-note="4"] [data-type="caption"] text').dblclick();
    await field(modal, "주석 글자 편집").fill("A 지점");
    await field(modal, "주석 글자 편집").press("Enter");
    await button(modal, "삽화 넣기");
    await page.locator(".drawing image").waitFor();
    const m = (await json()).marks[0];
    assert.equal(m.notes.length, 6);
    assert.equal(m.notes[4].text, "A 지점");
    assert.equal(m.notes[5].kind, "line");
    assert.equal(m.url.length, source.length);
    assert.equal(log.length, 1);
  },
  async aiCityRoute({page, json, shot}) {
    const log = await service(page, (i, r) => {
      if (i) return done;
      const line = r.words.split("\n").find((s) => s.startsWith("worldMap → "));
      if (!line) return {patch: [], summary: "no map"};
      return {
        ...JSON.parse(line.slice("worldMap → ".length)),
        summary: "서울, 도쿄, 오사카의 위치와 이동 경로를 표시했습니다.",
      };
    });
    await start(page);
    await configure(page, {reviews: 1, examples: 2});
    await type(
      page,
      "서울에서 도쿄를 거쳐 오사카로 가는 경로를 그려 줘. 기호를 (가)부터 붙이고 10° 간격의 위경선을 넣어 줘.",
    );
    await received(page);
    assert.equal(log.length, 2);
    assert.ok(log[0].words.includes("126.9978"));
    assert.ok(!log[0].words.match(/Source example [^\s]+-(?:physics|mulli|saeng|hwahak|jigu)[^\s]+/));
    assert.ok(log[0].words.match(/Source example [^\s]+-segyeji-/));
    assert.ok(log[0].words.includes("Source example 2025-CSAT-segyeji-Q11-F01"));
    assert.ok(log[1].words.includes("/marks/0/pins"));
    await shot("ai-city-route");
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const m = (await json()).marks[0];
    assert.equal(m.type, "worldMap");
    assert.equal(m.grid.longitude, 10);
    assert.deepEqual(
      m.pins.map((r) => r.label),
      ["(가)", "(나)", "(다)"],
    );
    assert.deepEqual(m.routes, [
      {from: 0, to: 1},
      {from: 1, to: 2},
    ]);
  },
  async aiMap({page, json, shot}) {
    const log = await service(page, (i, r) => {
      if (i) return done;
      const example = r.words.split("\n").find((s) => s.startsWith("koreaMap → "));
      if (!example) return {patch: [], summary: "no map"};
      return {...JSON.parse(example.slice("koreaMap → ".length)), summary: "충청권 세 지역을 순서대로 표시했습니다."};
    });
    await start(page);
    await configure(page, {reviews: 1, examples: 3});
    await type(
      page,
      "2027학년도 6월 한국지리 11번의 기호를 참고해 충청권 시군 지도에 청주시, 대전, 충주를 (가) (나) (다)로 표시해 주세요.",
    );
    await received(page);
    assert.equal(log.length, 2);
    assert.ok(log[0].words.includes("Source example 2027-JUN-hangukji-Q11-F01"));
    assert.ok(log[0].words.includes('"43110"=충북 청주시'));
    assert.ok(log[1].words.includes("/marks/0/regions"));
    await shot("ai-map-rag");
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const m = (await json()).marks[0];
    assert.equal(m.type, "koreaMap");
    assert.equal(m.level, "city");
    assert.deepEqual(m.provinces, ["30", "36", "43", "44"]);
    assert.deepEqual(
      m.regions.map((r) => [r.id, r.label]),
      [
        ["43110", "(가)"],
        ["30", "(나)"],
        ["43130", "(다)"],
      ],
    );
  },
  async usageAnalytics({page, wait, insert, click, shot}) {
    const host = "https://kice-figure.vercel.app/";
    const injected = () => page.locator('script[src*="/_vercel/insights/"]').count();
    const records = () => page.evaluate(() => window.vaq?.filter(([name]) => name === "event").map(([, v]) => v) ?? []);
    const current = (event) =>
      page.evaluate((type) => {
        const hook = window.vaq?.find(([name]) => name === "beforeSend")?.[1];
        return hook?.({type, url: location.href});
      }, event);
    assert.equal(await injected(), 0);
    const client = await service(page, (i) =>
      i === 0
        ? {patch: [add({preset: "trajectory", set: {mistyped: "secret-value"}})]}
        : {summary: "private-text", patch: [add(element("비공개 문항"))]},
    );
    await page.goto(host + "?diagnostic=private#private");
    await page.locator(".insert-trigger").waitFor();
    await wait();
    assert.equal(await injected(), 1);
    for (const type of ["event", "pageview"]) assert.equal((await current(type)).url, host);
    assert.equal(await page.evaluate(() => window.vaq.filter(([key]) => key === "pageview").length), 1);
    await page.locator(".ai-quick").click();
    await configure(page, {reviews: 0, examples: 0, lookup: "off"});
    await type(page, "비공개 문항 secret-value");
    await received(page, "error");
    assert.equal(client.length, 1);
    await button(page, "AI 재요청 1회");
    await received(page);
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    await wait();
    for (let i = 0; i < 2; i++) {
      await button(page, "내보내기");
      await click("SVG · 보이는 레이어");
      await wait();
    }
    const events = await records();
    const entries = (key) => events.filter((e) => e.name === key).map((e) => e.data);
    assert.deepEqual(entries("Document Open"), [{source: "blank"}]);
    assert.equal(entries("First Edit").length, 1);
    assert.deepEqual(
      entries("AI Start").map((e) => e.mode),
      ["blank", "retry"],
    );
    assert.deepEqual(
      entries("AI Result").map((e) => e.outcome),
      ["schema", "generated"],
    );
    assert.deepEqual(entries("AI Invalid"), [{phase: "compose", cause: "schema"}]);
    assert.deepEqual(entries("AI Decision"), [{action: "apply", medium: "text"}]);
    for (const key of ["First Export", "Export Edited"])
      assert.deepEqual(entries(key), [{source: "blank", format: "svg"}]);
    assert.doesNotMatch(
      JSON.stringify(events),
      /private|secret-value|비공개|vision.test|fixture|vision-1|문항|\/(marks|v1)/,
    );
    assert.ok(events.every((e) => Object.keys(e.data).length <= 2));
    await button(page, "Figure Studio 메뉴");
    await click("사용 통계 설정");
    await wait(250);
    await shot("analytics-settings");
    const toggle = page.getByRole("switch", {name: "이 브라우저에서 사용 통계 보내기"});
    await toggle.click();
    assert.equal(await current("event"), null);
    await page.keyboard.press("Escape");
    await insert("막대그래프");
    assert.deepEqual(await records(), events);
    await page.reload();
    await page.locator(".insert-trigger").waitFor();
    assert.equal(await injected(), 0);
    await page.evaluate(() => localStorage.removeItem("kice-figure.analytics.off"));
    await page.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", {value: true}));
    await page.reload();
    await page.locator(".insert-trigger").waitFor();
    assert.equal(await injected(), 0);
  },
  async aiLocal({page, wait, shot, json}) {
    const responses = [
      '{"patch":[{"op":"add","path":"/marks/-","value":{"preset":"trajectory","set":{"misstyped":10}}}]}',
      '다음처럼 고쳤습니다.\n```json\n{"patch":[{"op":"replace","path":"marks[0].points[1].label","value":"최고점"},],}\n```',
    ];
    const log = await service(page, (i) => responses[i] ?? done);
    await start(page);
    await configure(page, {reviews: 3});
    await type(page, "포물선 운동과 최고점을 그려 줘");
    await received(page, "error");
    assert.equal(log.length, 1);
    assert.ok(!Object.hasOwn(log[0].payload, "response_format"));
    assert.ok(log[0].words.includes('trajectory → {"patch"'));
    assert.ok(log[0].words.includes("Insert then customize"));
    assert.ok(log[0].words.includes("*arcs"));
    await button(page, "직접 수정");
    await field(page, "AI 변경안 JSON").fill('[{"op":"remove","path":"/marks/4"}]');
    await button(page, "검사 및 미리보기");
    await page.locator(".ai-fix .ai-problem").waitFor();
    await button(page, "받은 응답 복원");
    assert.ok((await field(page, "AI 변경안 JSON").inputValue()).includes("misstyped"));
    await button(page, "포물선과 운동 경로 예시");
    await button(page, "검사 및 미리보기");
    await connected(page, "시안에 추가").waitFor();
    await wait(190);
    await shot("ai-local-fix");
    await button(page, "시안에 추가");
    await received(page);
    assert.equal(log.length, 1);
    await button(page, "이미지 검토 생략");
    await type(page, "두 번째 위치의 표기를 최고점으로 바꿔 줘");
    await received(page);
    await wait(350);
    assert.equal(log.length, 2);
    assert.ok(log[1].words.includes("/marks/0/points/1/label/text"));
    assert.ok(!log[1].payload.messages[0].content.includes("artboard is empty"));
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const mark = (await json()).marks[0];
    assert.equal(mark.type, "trajectory");
    assert.equal(mark.points[1].label.text, "최고점");
  },
  async aiLookupCancel({page, wait}) {
    let cancel;
    const hold = new Promise((resolve) => (cancel = resolve));
    const log = await service(page, async (i, {words}) => {
      if (!words.includes("Extract one query")) return done;
      if (i === 0) {
        await hold;
        return null;
      }
      return {queries: ["지구과학Ⅰ 지층 단면"]};
    });
    await start(page);
    await configure(page, {reviews: 0});
    await attachExam(page);
    await connected(page, "이미지 검색 중지").waitFor();
    await wait(100);
    await button(page, "이미지 검색 중지");
    cancel();
    await page.getByText("이미지 검색을 중지했습니다.").waitFor();
    await wait(750);
    assert.equal(log.length, 1);
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 2);
    assert.ok(log[1].words.includes("2025-CSAT-earth1-Q16-F01"));
    await button(page, "이미지 검색 실행");
    await page.locator(".ai-phrase").getByText("지구과학Ⅰ 지층 단면").waitFor();
    assert.equal(log.length, 3);
  },
  async aiLookupRace({page, wait}) {
    let resume;
    const held = new Promise((resolve) => (resume = resolve));
    const log = await service(page, async (i, {words, images}) => {
      if (!words.includes("Extract one query")) return done;
      if (i === 0) await held;
      return {queries: images.map(() => "물리학Ⅰ 빗면 운동")};
    });
    await start(page);
    await configure(page, {reviews: 0});
    await attachExam(page);
    await button(page, "AI 요청 보내기");
    await received(page, "search");
    await wait(850);
    assert.equal(log.length, 1);
    resume();
    await received(page);
    assert.equal(log.length, 2);
    assert.match(log[1].words, /inclineTrack →/);
    await attachExam(page, ["2025-CSAT-earth1-Q16-F02"]);
    await wait(1100);
    assert.equal(log.length, 3);
    assert.equal(log[2].images.length, 1);
    assert.notEqual(log[0].images[0], log[2].images[0]);
    await button(page, "첨부 이미지 1 삭제");
    await wait(700);
    assert.equal(log.length, 3);
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 4);
    assert.ok(!log[3].words.includes("2025-CSAT-earth1-Q16-F01"));
    assert.ok(log[3].words.includes("2025-CSAT-earth1-Q16-F02"));
  },
  async aiLookupFallback({page, wait, shot}) {
    const log = await service(page, (i, {words}) =>
      words.includes("Extract one query")
        ? i === 0
          ? '{"queries":"wrong shape"}'
          : {queries: ["지구과학Ⅰ 지층 단면"]}
        : done,
    );
    await start(page);
    await configure(page, {reviews: 0, wire: "responses", lookup: "submit"});
    await attachExam(page, ["2025-CSAT-earth1-Q16-F01", "2025-CSAT-earth1-Q16-F02"]);
    await wait(800);
    assert.equal(log.length, 0);
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 2);
    assert.equal(log[0].images.length, 2);
    assert.ok(log[1].words.includes("2025-CSAT-earth1-Q16-F01") && log[1].words.includes("2025-CSAT-earth1-Q16-F02"));
    assert.ok(log[0].url.endsWith("/responses"));
    assert.ok((await page.locator(".ai-panel").innerText()).includes("검색어를 가져오지 못했습니다"));
    await shot("ai-image-fallback");
    await button(page, "첨부 이미지 2 삭제");
    await button(page, "이미지 검색 실행");
    await page.locator(".ai-phrase").getByText("지구과학Ⅰ 지층 단면").waitFor();
    assert.equal(log.length, 3);
    assert.equal(log[2].images.length, 1);
    await button(page, "AI 연결 설정");
    await selectChoice(field(page, "이미지 검색 시점"), "off");
    await button(page, "연결 설정 저장");
    await page.locator(".ai-config").waitFor({state: "hidden"});
    await button(page, "첨부 이미지 1 삭제");
    await attachExam(page);
    await wait(820);
    assert.equal(log.length, 3);
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 4);
    assert.ok(!log[3].words.includes("Extract one query"));
    assert.ok(log[3].words.includes("Source example 2025-CSAT-earth1-Q16-F01"));
    await button(page, "기출 편집본 새 탭에서 열기");
    await page.getByRole("tab", {name: /2025 수능.*16번/, selected: true}).waitFor();
    assert.equal(await page.locator(".document-tabs .tab-trigger").count(), 2);
  },

  async aiLookup({page, wait, shot}) {
    const hint = "물리학Ⅰ 포물선 운동 궤적";
    const log = await service(page, (i, {words}) =>
      words.includes("Extract one query")
        ? {queries: [hint]}
        : i === 1
          ? {summary: "지층 단면", patch: [add({preset: "strata", at: {x: 310, y: 180}})]}
          : done,
    );
    await start(page);
    await configure(page, {reviews: 1, output: "structured"});
    await textArea(page).fill("나의 비공개 요청");
    await attachExam(page);
    await connected(page, "기출 편집본 새 탭에서 열기").waitFor();
    await page.locator(".ai-phrase").getByText(hint).waitFor();
    assert.equal(log.length, 1);
    assert.equal(log[0].images.length, 1);
    assert.ok(!log[0].words.includes("나의 비공개 요청") && !log[0].words.includes("비공개.png"));
    assert.equal(log[0].payload.response_format.json_schema.name, "figure_search");
    assert.ok(!log[0].words.includes("Current figure"));
    await page.locator(".ai-via").filter({hasText: "이미지 검색"}).first().waitFor();
    assert.ok((await page.locator(".ai-source-list").innerText()).includes("물리"));
    await wait(200);
    await shot("ai-image-retrieval");
    await button(page, "이미지 검색어 수정");
    await field(page, "이미지 검색어").fill("화학Ⅰ 삼각 플라스크 기체");
    await field(page, "이미지 검색어").press("Enter");
    assert.ok((await page.locator(".ai-source-list").innerText()).includes("화학"));
    await button(page, "자동 검색어 복원");
    await textArea(page).fill("");
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 3);
    assert.ok(log[1].words.includes("Source example 2025-CSAT-earth1-Q16-F01"));
    assert.ok(log[1].words.includes("trajectory →"));
    assert.ok(log[1].words.includes("이미지 검색"));
    assert.equal(log[1].images.filter((v) => v === log[0].images[0]).length, 1);
    assert.equal((log[1].words.match(/Source example /g) || []).length, 3);
    await type(page, "라벨을 약간 왼쪽으로 옮겨 줘");
    await received(page);
    assert.equal(log.filter((l) => l.words.includes("Extract one query")).length, 1);
    assert.equal(log.length, 4);
    await wait(100);
    await shot("ai-image-result");
  },
  async aiSelectionContext({page, wait, shot, h, json, insert, tap}) {
    const replies = [
      {summary: "포물선 운동", patch: [add({preset: "trajectory", at: {x: 315, y: 174}, set: {name: "실험 경로"}})]},
      {summary: "지점의 이름을 변경", patch: [replace("/marks/0/points/1/label/text", "최고점")]},
      done,
      done,
    ];
    const log = await service(page, (i) => replies[i] ?? done);
    await start(page);
    await configure(page, {reviews: 0, examples: 0});
    await type(page, "포물선 운동 경로를 만들어 줘");
    await received(page);
    const policy = log[0].payload.messages[0].content;
    assert.ok(policy.includes("기본 도형으로 그리는 것은 최후의 수단"));
    assert.ok(policy.includes("trajectory") && policy.includes("strata") && policy.includes("flowDiagram"));
    assert.ok(log[0].words.includes("trajectory →"));
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const marker = (await json()).marks[0];
    assert.equal(marker.type, "trajectory");
    assert.equal(marker.name, "실험 경로");
    await tap(h("위치 2 시각"));
    await page.keyboard.press("Control+k");
    await page.locator(".ai-context-chip img").waitFor();
    await wait(190);
    await shot("ai-focus-chip");
    await button(page, "선택 영역 미리보기");
    await page.getByAltText("선택한 부분 확대").waitFor();
    const crop = await page.getByAltText("선택한 부분 확대").getAttribute("src");
    await wait(230);
    await shot("ai-focus-preview");
    await page.keyboard.press("Escape");
    await type(page, "여기를 최고점으로 표기해 줘");
    await received(page);
    assert.equal(log[1].images.length, 2);
    assert.equal(log[1].images[1], crop);
    assert.notEqual(log[1].images[0], crop);
    assert.match(log[1].words, /Original canvas selection/);
    assert.ok(log[1].words.includes("/marks/0/points/1"));
    assert.ok(log[1].words.includes("Entire artboard"));
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    assert.equal((await json()).marks[0].points[1].label.text, "최고점");
    await insert("수직선과 구간");
    await page.keyboard.press("Control+a");
    await wait();
    await page.locator('.layer[data-layer-id="0"] .name').click({button: "right"});
    await page.getByRole("menuitem", {name: "AI에 선택 영역 참조"}).click();
    await page.locator(".ai-context-chip img").waitFor();
    assert.match(await page.locator(".ai-context-chip").textContent(), /2개 레이어/);
    await type(page, "선택한 둘을 참조");
    await received(page);
    assert.ok(log[2].words.includes('"selectedLayers":2'));
    assert.ok(log[2].words.includes("/marks/0") && log[2].words.includes("/marks/1"));
    await button(page, "선택 참조 지우기");
    await type(page, "선택은 그대로");
    await received(page);
    assert.ok(!log[3].words.includes("Original canvas selection"));
    assert.equal(log[3].images.length, 1);
  },
  async aiImages({page, wait, json, shot}) {
    const log = await service(page, (i) => (i === 0 ? {patch: [add(element("그래프", 143))]} : done));
    await start(page);
    await configure(page, {reviews: 2, examples: 0});
    const fieldFiles = field(page, "첨부할 이미지 파일");
    const upload = async (file) => {
      const picker = page.waitForEvent("filechooser");
      await button(page, "이미지 첨부");
      await (await picker).setFiles(file);
    };
    const url = "/library/2025-CSAT-earth1-Q16-F01.png";
    const bytes = Buffer.from(
      await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), url),
    );
    const file = {name: "개인자료.png", mimeType: "image/png", buffer: bytes};
    await upload(file);
    const first = connected(page, "첨부 이미지 1 확대");
    await first.waitFor();
    const source = await first.locator("img").getAttribute("src");
    await first.click();
    await page.locator(".ai-photo").waitFor();
    await wait(250);
    await shot("ai-enlarge");
    await button(page, "첨부 이미지 확대 보기");
    await page.keyboard.press("Escape");
    await wait(270);
    const send = async (method) =>
      textArea(page).evaluate(async (input, method) => {
        const data = new DataTransfer();
        const blob = await (await fetch("/library/2025-CSAT-earth1-Q16-F02.png")).blob();
        data.items.add(new File([blob], "개인사진.png", {type: blob.type}));
        if (method === "paste")
          input.dispatchEvent(new ClipboardEvent("paste", {clipboardData: data, bubbles: true, cancelable: true}));
        else {
          input.dispatchEvent(new DragEvent("dragover", {dataTransfer: data, bubbles: true, cancelable: true}));
          input.dispatchEvent(new DragEvent("drop", {dataTransfer: data, bubbles: true, cancelable: true}));
        }
      }, method);
    await send("paste");
    await connected(page, "첨부 이미지 2 확대").waitFor();
    await send("drop");
    await connected(page, "첨부 이미지 3 확대").waitFor();
    await shot("ai-attached");
    await button(page, "첨부 이미지 2 삭제");
    await page.keyboard.press("Control+Alt+t");
    await page.locator(".ai-quick:visible").click();
    assert.equal(await page.locator(".ai-attachments").count(), 0);
    await page.keyboard.press("Alt+1");
    await wait(230);
    assert.equal(await page.locator(".ai-attachment").count(), 2);
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 2);
    for (const call of log) {
      assert.equal(call.images.length, 3);
      assert.equal(call.images[1], source);
      assert.ok(call.words.includes("첨부 이미지"));
      assert.ok(call.words.includes("User attachment 2"));
      assert.doesNotMatch(call.words, /개인자료|개인사진/);
    }
    assert.deepEqual(log[1].images.slice(1), log[0].images.slice(1));
    assert.notEqual(log[1].images[0], log[0].images[0]);
    await button(page, "나란히");
    assert.equal(await field(page, "비교 기준").getAttribute("data-value"), "0");
    assert.equal(await page.locator(".ai-proof img").first().getAttribute("src"), source);
    await selectChoice(field(page, "비교 기준"), "1");
    assert.equal(await page.locator(".ai-proof img").first().getAttribute("src"), log[1].images[2]);
    await shot("ai-attached-after");
    await button(page, "첨부 이미지 1 삭제");
    await type(page, "이어서 다듬어 줘");
    await received(page);
    assert.equal(log[2].images.length, 2);
    assert.equal(log[2].images[1], log[1].images[2]);
    await button(page, "적용");
    assert.equal(await page.locator(".ai-attachments").count(), 0);
    await button(page, "도판 AI 닫기");
    assert.doesNotMatch(JSON.stringify(await json()), /base64|개인자료|개인사진/);
    await page.keyboard.press("Control+k");
    await fieldFiles.setInputFiles({...file, buffer: Buffer.from("invalid")});
    await page.locator(".ai-file-issue").waitFor();
    assert.equal(await page.locator(".ai-attachment").count(), 0);
    await fieldFiles.setInputFiles(Array.from({length: 5}, () => file));
    await connected(page, "첨부 이미지 4 확대").waitFor();
    assert.match(await page.locator(".ai-file-issue").innerText(), /최대 4장/);
    assert.equal(await page.locator(".ai-attachment").count(), 4);
  },
  async aiPhone({page, shot, wait}) {
    await page.setViewportSize({width: 390, height: 844});
    const log = await service(page, () => ({patch: [add(element("기체 A", 143)), add(element("기체 B", 143))]}));
    await start(page);
    await wait(270);
    await shot("ai-phone");
    await configure(page, {examples: 0, reviews: 0});
    const input = textArea(page);
    await input.fill("라벨을 그려 줘.");
    await input.press("Shift+Enter");
    assert.equal(log.length, 0);
    assert.equal(await input.inputValue(), "라벨을 그려 줘.\n");
    await button(page, "AI 요청 보내기");
    await received(page);
    await page.locator(".ai-warnings").waitFor();
    await page.locator(".ai-warnings summary").click();
    await shot("ai-phone-result");
    await button(page, "변경안 1 크게 보기");
    await button(page, "겹쳐 비교");
    await shot("ai-phone-proof");
    await button(page, "AI 패널 열기");
    await button(page, "적용");
    await page.locator(".file-tab.active[data-status=saved]").waitFor();
    await page.reload();
    await page.locator(".drawing >svg").waitFor();
    assert.equal(log.length, 1);
    assert.equal(await page.locator(".ai-proof").count(), 0);
    assert.match(await page.locator(".drawing>svg").textContent(), /기체 A/);
  },
  async aiRecovery({page, shot, wait, json}) {
    let release;
    const pending = new Promise((r) => (release = r));
    const log = await service(page, async (i) => {
      if (!i) await pending;
      return i < 2 ? "not a JSON result" : {summary: "완료", patch: [add(element("완료"))]};
    });
    await start(page);
    await configure(page, {reviews: 0, examples: 0});
    const name = "2025-CSAT-earth1-Q16-F01";
    await button(page, "참고 기출 선택");
    await field(page, "참고 기출 검색").fill(name);
    await wait(220);
    await page.locator(".ai-found button").first().click();
    await shot("ai-pin");
    await button(page, "선택 완료");
    await type(page, "가져온 예시를 참고해서 단층을 그려 줘.");
    await received(page, "compose");
    await wait(140);
    await button(page, "AI 생성 중지");
    release();
    await received(page, "stopped");
    assert.equal(log.length, 1);
    assert.ok(log[0].words.includes(name));
    assert.equal(log[0].images.length, 2);
    await button(page, "요청 수정");
    assert.ok((await textArea(page).inputValue()).includes("단층"));
    await textArea(page).press("Enter");
    await received(page, "error");
    await wait(300);
    assert.equal(log.length, 2);
    await shot("ai-invalid");
    await button(page, "AI 재요청 1회");
    await received(page);
    assert.equal(log.length, 3);
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    assert.equal((await json()).marks.length, 1);
  },
  async aiTabs({page, shot, insert, json, wait}) {
    let resolve;
    const hold = new Promise((r) => (resolve = r));
    const data = await service(page, async (i) => {
      if (!i) await hold;
      return {summary: "작업 완료", patch: [add(element(i ? "다른 탭" : "첫 번째 탭"))]};
    });
    await start(page);
    await configure(page, {reviews: 0, examples: 0});
    await type(page, "첫 도판");
    await received(page, "compose");
    await page.locator(".tab-ai").waitFor();
    await shot("ai-working");
    await page.keyboard.press("Control+Alt+t");
    const tabs = page.getByRole("tablist", {name: "작업 파일"}).getByRole("tab");
    await tabs.nth(1).waitFor();
    await page.locator(".ai-quick:visible").click();
    await textArea(page).fill("두 번째 도판");
    assert.equal(await page.locator(".ai-progress:visible").count(), 0);
    await tabs.first().click();
    await button(page, "원본 편집");
    await insert("포물선과 운동 경로");
    await tabs.nth(1).click();
    resolve();
    await page.locator('.tab-ai[aria-label="AI 변경안 있음"]').waitFor();
    assert.equal(await textArea(page).inputValue(), "두 번째 도판");
    await textArea(page).press("Enter");
    await received(page);
    assert.equal(data.length, 2);
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    assert.equal((await json()).marks[0].encode.update.text.value, "다른 탭");
    await tabs.nth(0).click();
    await page.getByText(/원본이 바뀌었습니다/).waitFor();
    assert.ok(!(await connected(page, "적용").isEnabled()));
    await shot("ai-conflict");
    await button(page, "새 탭으로");
    await tabs.nth(2).waitFor();
    await wait(250);
    assert.equal((await json()).marks[0].encode.update.text.value, "첫 번째 탭");
    await tabs.first().click();
    await button(page, "변경안 버리기");
    await button(page, "모두 버리기");
    await button(page, "도판 AI 닫기");
    assert.equal((await json()).marks[0].type, "trajectory");
  },
  async aiSettings({page, wait}) {
    const log = await service(page, () => done);
    await start(page);
    await configure(page, {reviews: 0, examples: 0, output: "json"});
    const stored = () =>
      page.evaluate(async () => {
        const get = (req) =>
          new Promise((resolve) => {
            req.onsuccess = () => resolve(req.result);
          });
        const db = await get(indexedDB.open("figure-studio-connections"));
        const tx = db.transaction(["recents", "figures"]);
        const [configs, keys] = await Promise.all([
          get(tx.objectStore("recents").getAll()),
          get(tx.objectStore("figures").getAll()),
        ]);
        db.close();
        return {
          plain: JSON.stringify([configs, keys, localStorage]).includes("test-only-fixture"),
          keys: keys.map((t) => [t.key.extractable, t.cipher instanceof ArrayBuffer]),
        };
      });
    assert.deepEqual(await stored(), {plain: false, keys: [[false, true]]});
    await page.reload();
    await page.locator(".ai-quick").click();
    await page.getByText("vision-1", {exact: true}).waitFor();
    await type(page, "새로 열기");
    await received(page);
    assert.equal(log[0].key, "Bearer test-only-fixture");
    await button(page, "AI 연결 설정");
    assert.equal(log[0].payload.response_format.type, "json_object");
    assert.equal(await field(page, "응답 형식").getAttribute("data-value"), "json");
    assert.equal(await field(page, "API 키").inputValue(), "");
    assert.equal(await field(page, "Base URL").inputValue(), target);
    await button(page, "목록 불러오기");
    await selectChoice(field(page, "사용 가능한 모델"), "vision-2");
    await field(page, "Base URL").fill("http://vision.test/api");
    await button(page, "연결 설정 저장");
    await page.locator(".ai-config .ai-problem").waitFor();
    await field(page, "Base URL").fill("https://vision.test/other/v1/chat/completions");
    await button(page, "연결 설정 저장");
    await type(page, "다른 주소");
    await received(page);
    assert.equal(log[1].url, "https://vision.test/other/v1/chat/completions");
    assert.equal(log[1].key, undefined);
    assert.deepEqual(await stored(), {plain: false, keys: []});
    await button(page, "AI 연결 설정");
    await field(page, "API 키").fill("test-only-fixture");
    await page.getByRole("checkbox", {name: "브라우저에 키 저장"}).uncheck();
    await button(page, "연결 설정 저장");
    await type(page, "기억하지 않기");
    await received(page);
    assert.equal(log[2].key, "Bearer test-only-fixture");
    assert.deepEqual(await stored(), {plain: false, keys: []});
    await page.reload();
    await page.locator(".ai-quick").click();
    await wait(250);
    await type(page, "키 없이");
    await page.locator(".ai-config").waitFor();
    assert.equal(log.length, 3);
  },
  async aiSelected({page, wait, shot, json}) {
    const path = "/marks/0/encode/update/text/value";
    const replies = [
      {summary: "문자 두 개", patch: [add(element("원본")), add(element("바꾸지 마", 200))]},
      {patch: [replace(path.replace("/0/", "/1/"), "범위 밖")]},
      {summary: "선택한 문자만 수정", patch: [replace(path, "고친 값")]},
      {summary: "검토 후 다시 수정", patch: [replace(path, "최종 값")]},
    ];
    const log = await service(page, (i) => replies[i] ?? done);
    await start(page);
    await configure(page, {reviews: 0, examples: 0, wire: "responses", output: "structured"});
    await type(page, "두 라벨");
    await received(page);
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    await page.locator('.layer[data-layer-id="0"] .name').click({button: "right"});
    await page.getByRole("menuitem", {name: /AI로 선택한 레이어 수정/}).click();
    await wait();
    await page.getByText("선택 1개만", {exact: true}).waitFor();
    await type(page, "선택한 라벨의 문구만 수정해 줘");
    await received(page, "error");
    assert.equal(log.length, 2);
    await button(page, "AI 재요청 1회");
    await received(page);
    assert.equal(log.length, 3);
    assert.ok(log.every((c) => c.url.endsWith("/responses") && c.payload.store === false));
    assert.equal(log[0].payload.text.format.type, "json_object");
    const format = log[1].payload.text.format;
    assert.equal(format.name, "figure_labels");
    assert.deepEqual(format.schema.properties.patch.items.properties.path.enum, [path]);
    assert.equal(log[2].payload.text.format.type, "json_object");
    assert.ok(log[1].words.includes("Only edit within these layers: /marks/0"));
    assert.ok(!log[1].payload.instructions.includes("PRESET IDS"));
    assert.ok(!log[1].words.includes("바꾸지 마"));
    assert.ok(log[2].words.includes("선택한 레이어 내부만"));
    assert.equal(log[1].images[0], log[2].images[0]);
    await type(page, "다시 고쳐 줘");
    await received(page);
    assert.equal(log.length, 4);
    assert.ok(log[3].words.includes("고친 값"));
    assert.notEqual(log[3].images[0], log[2].images[0]);
    await shot("ai-selected");
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const read = async () => (await json()).marks.map((m) => m.encode.update.text.value);
    assert.deepEqual(await read(), ["최종 값", "바꾸지 마"]);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await read(), ["원본", "바꾸지 마"]);
  },
  async aiPlan({page, wait, shot, json}) {
    const calls = [];
    let loggedIn = false;
    const active = {id: "local-profile", welcome: true, name: "개인 계정"};
    let popup = false;
    await page.context().route("http://127.0.0.1:47291/**", async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      const reply = (data) => route.fulfill({headers: attributes, ...data});
      if (req.method() === "OPTIONS") return reply({status: 204});
      if (path === "/start/temporary") {
        popup = true;
        return reply({contentType: "text/html", body: "<title>Connected</title>"});
      }
      const body = req.postDataJSON();
      calls.push({path, body, headers: req.headers()});
      if (path === "/login") return reply({json: {attempt: "temporary"}});
      if (path === "/welcome") {
        active.welcome = false;
        return reply({json: {ok: true}});
      }
      if (path === "/logout") {
        loggedIn = false;
        return reply({json: {revoked: true}});
      }
      if (path === "/models")
        return reply({
          json: {
            models: [
              {id: "vision-test", label: "이미지 모델"},
              {id: "test-2", label: "다른 모델"},
            ],
          },
        });
      if (path === "/status") {
        if (body.attempt === "temporary") loggedIn = true;
        return reply({
          json: {login: loggedIn ? "complete" : undefined, saved: [], active: loggedIn ? active : undefined},
        });
      }
      if (path === "/draw") {
        const data = {text: JSON.stringify({summary: "라벨을 추가했습니다.", patch: [add(element("플랜 테스트"))]})};
        return reply({
          contentType: "application/x-ndjson",
          body: JSON.stringify({characters: 5}) + "\n" + JSON.stringify({data}) + "\n",
        });
      }
      return reply({status: 400});
    });
    await start(page);
    await button(page, "AI 연결 설정");
    await button(page, "ChatGPT 계정");
    await wait(380);
    await shot("ai-login");
    const link = page.locator("a[download]").first();
    assert.match(await link.getAttribute("href"), /kice-figure-chatgpt.mjs/);
    await button(page, "Continue with ChatGPT");
    await page.locator(".ai-welcome").waitFor();
    await shot("ai-welcome");
    assert.ok(popup);
    assert.equal(await connected(page, "연결 설정 저장").isEnabled(), false);
    await button(page, "확인");
    await selectChoice(field(page, "ChatGPT 모델"), "test-2");
    await selectChoice(field(page, "자동 이미지 검토"), "0");
    await selectChoice(field(page, "자동 참고 기출"), "0");
    await shot("ai-connected");
    await button(page, "연결 설정 저장");
    await page.locator(".ai-usage").waitFor();
    await type(page, "플랜 테스트 라벨을 달아 줘.");
    await received(page);
    assert.deepEqual(
      calls.map((v) => v.path),
      ["/status", "/login", "/status", "/models", "/welcome", "/draw"],
    );
    assert.equal(calls.at(-1).body.account, "local-profile");
    assert.equal(calls.at(-1).body.model, "test-2");
    assert.ok(calls.at(-1).body.request.image.startsWith("data:image/png"));
    assert.ok(calls.every((v) => v.headers["x-figure-studio"] === "1" && !v.headers.authorization));
    await shot("ai-plan");
    await button(page, "적용");
    await button(page, "AI 연결 설정");
    await button(page, "로그아웃");
    await connected(page, "로그아웃").waitFor({state: "hidden"});
    await connected(page, "Continue with ChatGPT").waitFor();
    await page.keyboard.press("Escape");
    await wait(280);
    assert.equal(await page.locator(".ai-usage").count(), 0);
    await button(page, "도판 AI 닫기");
    assert.equal((await json()).marks[0].encode.update.text.value, "플랜 테스트");
  },
  async aiBlank({page, shot, wait, json}) {
    const exam = "2025-CSAT-earth1-Q16-F01";
    const path = "/marks/0/intrusions/1/label/text";
    const examples = [
      {base: exam, patch: [replace(path, "P")], summary: "기출을 바탕으로 P로 변경했습니다."},
      {patch: [replace(path, "Q")], summary: "위치를 확인하고 Q로 고쳤습니다."},
      done,
    ];
    const log = await service(page, (i) => examples[i] ?? done);
    await page.locator(".ai-quick").waitFor();
    await shot("ai-stage");
    await start(page);
    await wait(320);
    await shot("ai-empty");
    await button(page, "AI 연결 설정");
    await wait(315);
    await shot("ai-settings");
    await page.keyboard.press("Escape");
    await configure(page);
    await textArea(page).fill("2025 수능 지구과학Ⅰ 16번 도판을 바탕으로 관입암의 이름을 Q로 바꿔 줘.");
    await page.locator(".ai-source-list img").first().waitFor();
    await shot("ai-retrieve");
    await button(page, "AI 요청 보내기");
    await received(page);
    assert.equal(log.length, 3);
    assert.ok(log.every((c) => c.url === target + "/chat/completions" && c.key === "Bearer test-only-fixture"));
    assert.ok(log[0].words.includes("Source example " + exam));
    assert.ok(log[0].words.includes("Editable JSON"));
    assert.ok(log[0].images.length >= 2);
    assert.ok(log[0].images.every((s) => /^data:image\/(png|jpeg);base64,/.test(s)));
    assert.notEqual(log[1].images[0], log[0].images[0]);
    assert.notEqual(log[2].images[0], log[1].images[0]);
    assert.ok(log[2].words.includes('"Q"'));
    await shot("ai-after");
    await button(page, "겹쳐 비교");
    await field(page, "수정 전 표시 비율").press("ArrowLeft");
    assert.equal(await field(page, "수정 전 표시 비율").inputValue(), "49");
    await button(page, "나란히");
    await shot("ai-side");
    await button(page, "변경안 1 미리보기");
    await button(page, "적용");
    await button(page, "도판 AI 닫기");
    const doc = await json();
    assert.equal(doc.marks[0].intrusions[1].label.text, "P");
    assert.ok(!JSON.stringify(doc).includes("test-only-fixture"));
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await json()).marks.length, 0);
  },
};
