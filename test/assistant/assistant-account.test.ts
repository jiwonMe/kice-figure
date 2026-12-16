import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp, rm, stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {generateKeyPair, SignJWT} from "jose";
import {accountManager, privateStore, type AccountStore} from "../../scripts/chatgpt/account.js";
import {hostedStudio as origin, localStudio} from "../../src/assistant/protocol.js";

const issuer = "https://auth.openai.com",
  client = "oaiapp_test";
const keys = generateKeyPair("RS256");
async function setup() {
  const {publicKey, privateKey} = await keys;
  let state: Awaited<ReturnType<AccountStore["read"]>>;
  const store: AccountStore = {
    read: async () => structuredClone(state),
    write: async (s) => {
      state = structuredClone(s);
    },
  };
  let auth: URLSearchParams;
  let count = 0,
    revocations = 0;
  const input = {
    scope: "openid profile chatgpt.tokens.use.direct",
    subject: "account-one",
    validNonce: true,
    issuer,
    audience: client,
    expires: 3600,
  };
  const net: typeof fetch = async (u, init) => {
    const params = init?.body as URLSearchParams;
    if (u === issuer + "/.well-known/openid-configuration")
      return Response.json({issuer, revocation_endpoint: issuer + "/revoke"});
    if (u === issuer + "/revoke") {
      assert.equal(params.get("token_type_hint"), "refresh_token");
      assert.equal(params.get("client_id"), client);
      revocations++;
      return new Response();
    }
    assert.equal(u, issuer + "/api/accounts/oauth/token");
    assert.equal(params.get("client_id"), client);
    assert.equal(params.get("resource"), "https://api.openai.com/v1");
    if (params.get("grant_type") === "refresh_token") {
      count++;
      return Response.json({access_token: "new-access", refresh_token: "replacement", expires_in: 3600});
    }
    assert.equal(params.get("redirect_uri"), auth.get("redirect_uri"));
    assert.equal(
      createHash("sha256").update(params.get("code_verifier")!).digest("base64url"),
      auth.get("code_challenge"),
    );
    const jwt = await new SignJWT({
      email: "drawing@example.org",
      nonce: input.validNonce ? auth.get("nonce") : "mismatch",
    })
      .setProtectedHeader({alg: "RS256"})
      .setIssuer(input.issuer)
      .setSubject(input.subject)
      .setExpirationTime("5m")
      .setAudience(input.audience)
      .sign(privateKey);
    return Response.json({
      id_token: jwt,
      scope: input.scope,
      expires_in: input.expires,
      access_token: "test-access",
      refresh_token: "initial-refresh",
    });
  };
  const load = () => accountManager(store, net, async () => publicKey);
  const manager = await load();
  function begin(id?: string, port?: number) {
    const {attempt} = manager.start(origin, id, port);
    const url = new URL(manager.launch(attempt));
    auth = url.searchParams;
    assert.equal(url.origin, issuer);
    assert.equal(auth.get("code_challenge_method"), "S256");
    assert.equal(auth.get("redirect_uri"), (port ? "http://127.0.0.1:" + port : localStudio) + "/auth/callback");
    const callback = new URLSearchParams({code: "code", state: auth.get("state")!});
    if (!id) callback.set("client_id", client);
    return {auth, attempt, callback};
  }
  return {manager, load, begin, input, store, counts: () => ({count, revocations})};
}

test("desktop sign-in and reauthorization keep their own loopback port through code exchange", async () => {
  const {manager, begin} = await setup();
  const first = begin(undefined, 51023);
  await manager.finish(first.callback);
  const id = manager.status(origin).active!.id;
  const next = begin(id, 51024);
  assert.equal(next.auth.get("client_id"), client);
  await manager.finish(next.callback);
  assert.equal(manager.status(origin, next.attempt).login, "complete");
  assert.equal(manager.status(origin).active?.id, id);
});

test("local registration binds the host, account, redirect and issuer without exposing credentials to the editor", async () => {
  const {manager, begin, load, counts} = await setup();
  const {auth, callback, attempt} = begin();
  assert.equal(auth.get("client_id"), "dynamic_agent_client");
  assert.equal(auth.get("agent_name_hint"), "KICE Figure Studio");
  await manager.finish(callback);
  const state = manager.status(origin, attempt);
  assert.equal(state.login, "complete");
  assert.equal(state.active?.name, "drawing@example.org");
  assert(state.active?.welcome);
  assert.doesNotMatch(JSON.stringify(state), /test-access|initial-refresh|oaiapp_test|id_token/);
  assert.equal(manager.status("http://localhost:5173").active, undefined);
  await assert.rejects(manager.finish(callback));
  const id = state.active!.id;
  await manager.welcome(origin, id);
  assert.equal((await load()).status(origin).active?.welcome, false);
  const again = begin(id);
  assert.equal(again.auth.get("client_id"), client);
  assert.equal(again.auth.get("ext_agent_host_id"), auth.get("ext_agent_host_id"));
  assert(!again.auth.has("agent_name_hint"));
  await manager.finish(again.callback);
  await manager.signOut(origin, id);
  assert.equal(counts().revocations, 1);
  assert.equal(manager.status(origin).active, undefined);
  assert(!begin(id).auth.has("id_token_hint"));
});
test("cancelled, mismatched, or unapproved attempts keep the currently active account intact", async () => {
  const {manager, input, begin} = await setup();
  await manager.finish(begin().callback);
  const id = manager.status(origin).active!.id;
  const cancelled = begin(id);
  manager.cancel(origin, cancelled.attempt);
  await assert.rejects(manager.finish(cancelled.callback));
  for (const key of ["state", "client_id", "error"]) {
    const {callback} = begin(id);
    callback.set(key, "different");
    await assert.rejects(manager.finish(callback));
  }
  for (const patch of [
    {subject: "changed"},
    {validNonce: false},
    {scope: "openid"},
    {audience: "other"},
    {issuer: "not-openai"},
  ]) {
    const initial = {...input};
    Object.assign(input, patch);
    await assert.rejects(manager.finish(begin(id).callback));
    Object.assign(input, initial);
  }
  assert.equal(manager.status(origin).active?.id, id);
});
test("concurrent requests serialize refresh and persist its replacement until logout", async () => {
  const {manager, input, begin, counts, store} = await setup();
  input.expires = 15;
  await manager.finish(begin().callback);
  const id = manager.status(origin).active!.id;
  let active: AbortSignal | undefined;
  const work = async (headers: HeadersInit, signal: AbortSignal) => {
    active = signal;
    assert.equal(new Headers(headers).get("Authorization"), "Bearer new-access");
    return new Response();
  };
  await Promise.all([1, 2, 3].map(() => manager.authorized(origin, id, new AbortController().signal, work)));
  assert.equal(counts().count, 1);
  assert.equal((await store.read())?.accounts[0].tokens?.refresh, "replacement");
  await manager.signOut(origin, id);
  assert(active?.aborted);
  assert.equal((await store.read())?.accounts[0].tokens, undefined);
});
test("the local credential record is written privately and atomically", async () => {
  const root = await mkdtemp(join(tmpdir(), "figure-account-"));
  try {
    const store = privateStore(root);
    await accountManager(store);
    const {host} = (await store.read())!;
    assert.match(host, /^urn:uuid:/);
    if (process.platform !== "win32") assert.equal((await stat(join(root, "account.json"))).mode & 0o777, 0o600);
    await accountManager(store);
    assert.equal((await store.read())!.host, host);
  } finally {
    await rm(root, {force: true, recursive: true});
  }
});
