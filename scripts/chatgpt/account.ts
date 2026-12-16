import {createHash, randomBytes, randomUUID} from "node:crypto";
import {mkdir, readFile, rename, writeFile, rm} from "node:fs/promises";
import {homedir} from "node:os";
import {join} from "node:path";
import {createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey} from "jose";
import {localStudio} from "../../src/assistant/protocol.js";
import {ProviderError} from "../../src/assistant/wire.js";

const issuer = "https://auth.openai.com";
const authorize = issuer + "/api/accounts/authorize";
const tokenEndpoint = issuer + "/api/accounts/oauth/token";
const resource = "https://api.openai.com/v1";
const direct = "chatgpt.tokens.use.direct";
const registration = "dynamic_agent_client";
const fresh = () => randomBytes(32).toString("base64url");
type Identity = {
  id: string;
  name: string;
  subject: string;
  client: string;
  origin: string;
  welcomed?: boolean;
  tokens?: Credentials;
};
type Credentials = {access: string; idToken: string; refresh: string; expires: number; scopes: string};
type State = {host: string; accounts: Identity[]; active: Record<string, string>};
type Login = {
  start: string;
  callback: string;
  state: string;
  nonce: string;
  verifier: string;
  origin: string;
  created: number;
  previous?: Identity;
  launched?: boolean;
  complete?: boolean;
  failed?: boolean;
};
export type AccountStore = {read: () => Promise<State | undefined>; write: (state: State) => Promise<void>};
type Encryption = {
  encrypt: (text: string) => Promise<Buffer>;
  decrypt: (bytes: Buffer) => Promise<string>;
};

/** This module only runs in the user's own loopback process. The credentials
 * file is outside the project and the static site. Write replacements atomically. */
export function privateStore(root = join(homedir(), ".kice-figure", "chatgpt"), encryption?: Encryption): AccountStore {
  const path = join(root, encryption ? "account.bin" : "account.json");
  return {
    async read() {
      try {
        const bytes = await readFile(path);
        return JSON.parse(encryption ? await encryption.decrypt(bytes) : bytes.toString("utf8")) as State;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return;
        throw e;
      }
    },
    async write(state) {
      await mkdir(root, {recursive: true, mode: 0o700});
      const tmp = join(root, randomUUID() + ".tmp");
      try {
        const text = JSON.stringify(state);
        await writeFile(tmp, encryption ? await encryption.encrypt(text) : text, {mode: 0o600, flag: "wx"});
        await rename(tmp, path);
      } finally {
        await rm(tmp, {force: true});
      }
    },
  };
}

const signIn = () => new ProviderError("login", "ChatGPT에 다시 로그인해 주세요.", 401);
export async function accountManager(
  store: AccountStore = privateStore(),
  net: typeof fetch = fetch,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json")),
) {
  const saved = await store.read();
  const state: State = saved ?? {host: "urn:uuid:" + randomUUID(), accounts: [], active: {}};
  if (!saved) await store.write(state);
  const logins = new Map<string, Login>();
  const activeRequests = new Map<string, AbortController>();
  // A new refresh token replaces the old one. Serialize registration, rotation
  // and revocation, but do not hold this lock during model inference.
  let tail = Promise.resolve();
  function exclusive<T>(work: () => Promise<T>) {
    const run = tail.then(work);
    tail = run.then(
      () => {},
      () => {},
    );
    return run;
  }
  const account = (origin: string, id?: string) =>
    state.accounts.find((a) => a.origin === origin && a.id === (id ?? state.active[origin]));
  function status(origin: string, attempt?: string) {
    const a = account(origin);
    const t = attempt ? logins.get(attempt) : undefined;
    return {
      ...(a?.tokens ? {active: {id: a.id, name: a.name, welcome: !a.welcomed}} : {}),
      saved: state.accounts.filter((s) => s.origin === origin).map(({id, name}) => ({id, name})),
      ...(attempt
        ? {login: !t || t.origin !== origin || t.failed || !live(t) ? "failed" : t.complete ? "complete" : "pending"}
        : {}),
    };
  }
  function live(t: Login) {
    return Date.now() - t.created < 10 * 60 * 1000;
  }
  function start(origin: string, id?: string, port?: number) {
    const previous = id ? account(origin, id) : undefined;
    if (id && !previous) throw signIn();
    for (const [key, t] of logins) if (!live(t) || t.origin === origin) logins.delete(key);
    const login: Login = {
      start: fresh(),
      // Pin the same loopback port for both phases of this PKCE exchange.
      callback: (port ? "http://127.0.0.1:" + port : localStudio) + "/auth/callback",
      nonce: fresh(),
      verifier: fresh(),
      state: fresh(),
      created: Date.now(),
      origin,
      previous,
    };
    logins.set(login.start, login);
    return {attempt: login.start};
  }
  function launch(start: string) {
    const t = logins.get(start);
    if (!t || t.launched || !live(t)) throw signIn();
    t.launched = true;
    const p = new URLSearchParams({
      client_id: t.previous?.client ?? registration,
      ext_agent_host_id: state.host,
      response_type: "code",
      redirect_uri: t.callback,
      scope: "openid profile email offline_access resource.invoke " + direct,
      resource,
      state: t.state,
      nonce: t.nonce,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(t.verifier).digest("base64url"),
    });
    if (!t.previous) p.set("agent_name_hint", "KICE Figure Studio");
    else if (t.previous.tokens?.idToken) p.set("id_token_hint", t.previous.tokens.idToken);
    return authorize + "?" + p.toString();
  }
  const post = (url: string, form: Record<string, string>) =>
    net(url, {method: "POST", redirect: "error", body: new URLSearchParams(form), signal: AbortSignal.timeout(25000)});
  async function grant(client: string, form: Record<string, string>, original?: Identity, nonce?: string) {
    const res = await post(tokenEndpoint, {...form, client_id: client, resource});
    if (!res.ok) {
      if (res.status === 400 || res.status === 401 || res.status === 403) throw signIn();
      throw new ProviderError("unavailable", "인증 서버에 연결할 수 없습니다.", 503);
    }
    const body = await res.json();
    const previous = nonce ? undefined : original?.tokens;
    const scopes = body.scope ?? previous?.scopes;
    if (typeof scopes !== "string" || !scopes.split(/\s+/).includes(direct)) throw signIn();
    let subject = original?.subject,
      name = original?.name;
    if (nonce || body.id_token) {
      if (!body.id_token) throw signIn();
      const {payload} = await jwtVerify(body.id_token, keys, {
        algorithms: ["RS256"],
        issuer,
        audience: client,
        requiredClaims: ["sub", "exp"],
      });
      if (!payload.sub || (nonce && payload.nonce !== nonce) || (original && payload.sub !== original.subject))
        throw signIn();
      subject = payload.sub;
      name =
        typeof payload.email === "string"
          ? payload.email
          : typeof payload.name === "string"
            ? payload.name
            : (original?.name ?? "ChatGPT");
    }
    const refresh = body.refresh_token ?? previous?.refresh;
    const expires = Number(body.expires_in);
    if (
      !subject ||
      !name ||
      typeof body.access_token !== "string" ||
      !body.access_token ||
      typeof refresh !== "string" ||
      !refresh ||
      !Number.isFinite(expires) ||
      expires <= 0
    )
      throw signIn();
    return {
      subject,
      name,
      tokens: {
        access: body.access_token,
        idToken: body.id_token ?? previous?.idToken,
        refresh,
        expires: Date.now() + expires * 1000,
        scopes,
      } as Credentials,
    };
  }
  async function finish(p: URLSearchParams) {
    const t = [...logins.values()].find((a) => a.state === p.get("state"));
    if (!t || !t.launched || t.failed || t.complete || !live(t) || !t.state) throw signIn();
    t.state = "";
    try {
      const client = p.get("client_id") ?? t.previous?.client;
      const code = p.get("code");
      if (p.has("error") || !code || !client || client === registration || (t.previous && client !== t.previous.client))
        throw signIn();
      await exclusive(async () => {
        const validated = await grant(
          client,
          {grant_type: "authorization_code", code, code_verifier: t.verifier, redirect_uri: t.callback},
          t.previous,
          t.nonce,
        );
        if (!logins.has(t.start) || !live(t)) throw signIn();
        const current = t.previous ?? state.accounts.find((a) => a.origin === t.origin && a.client === client);
        if (current && current.subject !== validated.subject) throw signIn();
        const id = current?.id ?? randomUUID();
        const info: Identity = {...current, ...validated, client, origin: t.origin, id};
        const accounts = [...state.accounts.filter((a) => a.id !== id), info];
        const active = {...state.active, [t.origin]: id};
        await store.write({...state, accounts, active});
        Object.assign(state, {accounts, active});
        t.complete = true;
      });
    } catch {
      t.failed = true;
      throw signIn();
    }
  }
  function cancel(origin: string, attempt: string) {
    if (logins.get(attempt)?.origin === origin) logins.delete(attempt);
  }
  function welcome(origin: string, id: string) {
    return exclusive(async () => {
      const a = account(origin, id);
      if (!a?.tokens) throw signIn();
      a.welcomed = true;
      await store.write(state);
    });
  }
  async function authorized(
    origin: string,
    id: string,
    signal: AbortSignal,
    work: (headers: HeadersInit, signal: AbortSignal) => Promise<Response>,
  ) {
    const get = () => account(origin);
    const token = await exclusive(async () => {
      const a = get();
      if (!a?.tokens || a.id !== id) throw signIn();
      if (a.tokens.expires - Date.now() <= 60000) {
        try {
          const rotated = await grant(a.client, {grant_type: "refresh_token", refresh_token: a.tokens.refresh}, a);
          a.tokens = rotated.tokens;
          await store.write(state);
        } catch (e) {
          if (e instanceof ProviderError && e.kind === "login") {
            delete a.tokens;
            await store.write(state);
          }
          throw e;
        }
      }
      return a.tokens.access;
    });
    let live = activeRequests.get(id);
    if (!live) activeRequests.set(id, (live = new AbortController()));
    if (get()?.id !== id || !get()?.tokens) throw signIn();
    return work({Authorization: "Bearer " + token}, AbortSignal.any([signal, live.signal]));
  }
  function signOut(origin: string, id: string) {
    return exclusive(async () => {
      const a = account(origin, id);
      if (!a) throw signIn();
      activeRequests.get(id)?.abort();
      activeRequests.delete(id);
      for (const [key, t] of logins) if (t.origin === origin) logins.delete(key);
      let revoked = false;
      if (a.tokens) {
        try {
          const config = await net(issuer + "/.well-known/openid-configuration", {
            signal: AbortSignal.timeout(8000),
            redirect: "error",
          }).then((r) => r.json());
          if (config.issuer === issuer && new URL(config.revocation_endpoint).origin === issuer) {
            const res = await post(config.revocation_endpoint, {
              client_id: a.client,
              token_type_hint: "refresh_token",
              token: a.tokens.refresh,
            });
            revoked = res.ok;
          }
        } catch {}
      }
      delete a.tokens;
      if (state.active[origin] === id) delete state.active[origin];
      await store.write(state);
      return {revoked};
    });
  }
  return {start, launch, finish, cancel, status, signOut, welcome, authorized};
}
