import assert from "node:assert/strict";
import {access, readFile} from "node:fs/promises";
import {join} from "node:path";
import test from "node:test";
import electron from "electron";
import {exportJWK, generateKeyPair, SignJWT} from "jose";
import {_electron} from "playwright";
import {root, temporary} from "./client.mjs";

const origin = "figure-studio://app";
const post = (base, key, caller = origin) => fetch(base + "/status", {
  method: "POST", headers: {Origin: caller, "Content-Type": "application/json", "X-Figure-Studio": key},
  body: "{}", signal: AbortSignal.timeout(5000),
});

test("desktop starts a private ChatGPT connector, uses browser sign-in and shuts down its own port", {timeout: 85000}, async t => {
  const profile = await temporary(t);
  const env = {...process.env};
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({
    executablePath: electron, args: [join(root, "dist/desktop"), "--user-data-dir=" + profile, "--use-mock-keychain"],
    env, timeout: 25000,
  });
  const errors = [];
  let base;
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    page.on("pageerror", e => errors.push(e.message));
    await page.locator(".file-tab.active").waitFor();
    const storage = join(profile, "ChatGPT", "account.bin");
    await assert.rejects(access(storage), {code: "ENOENT"});
    // Exercise the real local endpoints, but use a test issuer and never open a browser.
    const {publicKey, privateKey} = await generateKeyPair("RS256");
    await app.evaluate(({shell}, jwk) => {
      shell.openExternal = async url => { globalThis.lastLogin = url; };
      globalThis.fetch = async (url, options) => {
        switch (String(url)) {
          case "https://auth.openai.com/.well-known/jwks.json":
            return Response.json({keys: [jwk]});
          case "https://auth.openai.com/api/accounts/oauth/token":
            if (options.body.get("redirect_uri") !== globalThis.expectedCallback) throw Error("Unexpected redirect");
            return Response.json({
              id_token: globalThis.testIdentity, scope: "openid chatgpt.tokens.use.direct", expires_in: 3600,
              access_token: "test-access", refresh_token: "test-refresh",
            });
          case "https://api.openai.com/v1/models":
            if (new Headers(options.headers).get("authorization") !== "Bearer test-access") throw Error("Missing test grant");
            if (!globalThis.triedModels) {
              globalThis.triedModels = true;
              return Response.json({}, {status: 503});
            }
            return Response.json({models: [{slug: "gpt-4.1-mini", visibility: "list"}]});
          case "https://auth.openai.com/.well-known/openid-configuration":
            return Response.json({issuer: "https://auth.openai.com", revocation_endpoint: "https://auth.openai.com/test-revoke"});
          case "https://auth.openai.com/test-revoke":
            globalThis.revoked = options.body.get("token") === "test-refresh";
            return new Response(null, {status: 200});
          default: throw Error("Unexpected external request in desktop test");
        }
      };
    }, await exportJWK(publicKey));
    await page.getByRole("button", {name: "Figure Studio 메뉴"}).click();
    await page.getByRole("menuitem", {name: "ChatGPT 연결"}).click();
    const login = page.getByRole("button", {name: "Continue with ChatGPT"});
    await login.waitFor();
    assert.equal(await page.locator(".ai-config a[download],.ai-command,.ai-config details").count(), 0);
    assert.equal(await page.getByText("자동 이미지 검토", {exact: true}).count(), 0);
    assert.equal(await page.getByLabel("이미지 검색 시점").count(), 0);
    assert.equal(await page.getByRole("button", {name: "연결 설정 저장"}).count(), 0);
    await login.click();
    await page.getByRole("button", {name: /로그인 기다리는 중/}).waitFor();
    const [endpoint, second] = await page.evaluate(() => Promise.all([window.figureStudio.chatGPT(), window.figureStudio.chatGPT()]));
    base = endpoint.base;
    assert.equal(second.base, base);
    assert.equal(endpoint.key === second.key, true);
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.equal((await post(base, "1")).status, 403);
    assert.equal((await post(base, endpoint.key, "https://kice-figure.vercel.app")).status, 403);
    const status = await post(base, endpoint.key);
    assert.equal(status.status, 200);
    assert.deepEqual((await status.json()).saved, []);
    const encrypted = await readFile(storage);
    assert.equal(encrypted.includes("urn:uuid:"), false);
    assert.equal(await app.evaluate(async ({safeStorage}, bytes) => {
      const {result} = await safeStorage.decryptStringAsync(Buffer.from(bytes));
      return JSON.parse(result).accounts.length;
    }, [...encrypted]), 0);
    const launch = await app.evaluate(() => globalThis.lastLogin);
    assert.equal(new URL(launch).origin, base);
    const start = await fetch(launch, {redirect: "manual"});
    assert.equal(start.status, 302);
    const authorize = new URL(start.headers.get("location"));
    assert.equal(authorize.origin, "https://auth.openai.com");
    const callback = new URL(authorize.searchParams.get("redirect_uri"));
    assert.equal(callback.href, base + "/auth/callback");
    assert.equal((await fetch(launch, {redirect: "manual"})).status, 401);
    callback.searchParams.set("state", authorize.searchParams.get("state"));
    callback.searchParams.set("error", "access_denied");
    await fetch(callback);
    await page.getByRole("alert").filter({hasText: "계정을 연결하지 못했습니다"}).waitFor();
    await login.click();
    await page.getByRole("button", {name: /로그인 기다리는 중/}).click();
    await login.waitFor();
    await app.evaluate(() => { globalThis.lastLogin = undefined; });
    await login.click();
    await page.waitForResponse(res => res.url() === base + "/status" && res.request().method() === "POST");
    const url = await app.evaluate(() => globalThis.lastLogin);
    const redirect = await fetch(url, {redirect: "manual"});
    const params = new URL(redirect.headers.get("location")).searchParams;
    const token = await new SignJWT({nonce: params.get("nonce"), name: "Test profile"})
      .setProtectedHeader({alg: "RS256"}).setIssuer("https://auth.openai.com")
      .setSubject("fixture").setAudience("oaiapp_fixture").setExpirationTime("5m").sign(privateKey);
    await app.evaluate((_, {token, address}) => {
      globalThis.testIdentity = token;
      globalThis.expectedCallback = address;
    }, {token, address: params.get("redirect_uri")});
    const result = new URL(params.get("redirect_uri"));
    result.search = new URLSearchParams({state: params.get("state"), code: "test-code", client_id: "oaiapp_fixture"});
    await fetch(result);
    await page.locator(".ai-welcome").getByRole("button", {name: "확인"}).click();
    await page.getByText("Test profile", {exact: true}).waitFor();
    await page.getByRole("button", {name: "모델 목록 다시 불러오기"}).click();
    await page.getByLabel("이미지 검색 시점").first().waitFor();
    await page.getByRole("button", {name: "연결 설정 저장"}).click();
    await page.locator(".ai-config").waitFor({state: "detached"});
    assert.equal((await readFile(storage)).includes("test-refresh"), false);
    const connected = await (await post(base, endpoint.key)).json();
    assert.equal(connected.active.welcome, false);
    assert.doesNotMatch(JSON.stringify(connected), /test-access|test-refresh|oaiapp_fixture/);
    await app.evaluate(({Menu}) => {
      const menu = Menu.getApplicationMenu().items.find(item => item.label === "연결");
      menu.submenu.items.find(item => item.label === "ChatGPT 연결…").click();
    });
    await page.getByRole("button", {name: "로그아웃"}).click();
    await login.waitFor();
    assert.equal(await app.evaluate(() => globalThis.revoked), true);
    assert.equal((await (await post(base, endpoint.key)).json()).active, undefined);
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }
  await assert.rejects(post(base, "unused"));
});
