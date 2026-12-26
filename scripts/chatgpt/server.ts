import {createServer, type IncomingMessage, type ServerResponse} from "node:http";
import {randomBytes} from "node:crypto";
import {outputMode, outputModes} from "../../src/assistant/output.js";
import {localStudio, hostedStudios, requestBody, validModel, validModelRequest} from "../../src/assistant/protocol.js";
import {checkResponse, parseModels, ProviderError, readCompletion} from "../../src/assistant/wire.js";
import type {accountManager} from "./account.js";

const allowed = new Set([...hostedStudios, "figure-studio://app", "http://localhost:5173", "http://127.0.0.1:5173"]);
const service = "https://api.openai.com/v1";
const fail = (status = 400) => new ProviderError("request", "올바른 Figure Studio 요청이 아닙니다.", status);
async function payload(req: IncomingMessage) {
  const parts: Buffer[] = [];
  let n = 0;
  for await (const chunk of req) {
    n += chunk.length;
    if (n > 28_000_000) throw fail(413);
    parts.push(chunk);
  }
  try {
    const v = JSON.parse(Buffer.concat(parts).toString("utf8"));
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
  } catch {}
  throw fail();
}
function page(res: ServerResponse, ok: boolean) {
  const nonce = randomBytes(18).toString("base64");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; script-src 'nonce-" + nonce + "'",
  );
  res.setHeader("Content-Type", "text/html;charset=utf-8");
  res.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>KICE Figure Studio</title><style>html{color-scheme:dark;background:#161619;font:14px system-ui;color:#eee}main{max-width:380px;margin:22vh auto;padding:30px;text-align:center}i{font-size:48px;color:#b8a2ff}h1{font-size:22px}p{line-height:1.6;color:#bcbbc7}</style>
 <main><i>✦</i><h1>${ok ? "ChatGPT 연결 완료" : "연결이 완료되지 않았습니다"}</h1><p>${ok ? "창을 닫고 Figure Studio로 돌아가세요." : "창을 닫고 Figure Studio에서 계정과 플랜 사용 권한을 확인한 후 다시 시도하세요."}</p></main>
 <script nonce="${nonce}">history.replaceState(null,'','/');${ok ? "setTimeout(()=>window.close(),900)" : ""}</script></html>`);
}
export function companion(
  auth: Awaited<ReturnType<typeof accountManager>>,
  net: typeof fetch = fetch,
  desktop?: {origin: string; key: string},
) {
  return createServer(async (req, res) => {
    const origin = req.headers.origin ?? "";
    const consent = desktop ? origin === desktop.origin : allowed.has(origin);
    // This port belongs to our listener. Never derive OAuth URLs from Host or the request body.
    const port = desktop ? req.socket.localPort : undefined;
    const address = new URL(port ? "http://127.0.0.1:" + port : localStudio);
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    res.setHeader("Vary", "Origin");
    res.setHeader("Content-Type", "application/json;charset=UTF-8");
    const send = (body: unknown) => res.end(JSON.stringify(body) + "\n");
    try {
      if (req.headers.host !== address.host || !req.url?.startsWith("/") || req.url.startsWith("//")) throw fail(403);
      const u = new URL(req.url, address);
      if (u.origin !== address.origin) throw fail(403);
      if (req.method === "GET" && u.pathname.startsWith("/start/")) {
        const url = auth.launch(u.pathname.slice(7));
        res.writeHead(302, {Location: url}).end();
        return;
      }
      if (req.method === "GET" && u.pathname === "/auth/callback") {
        try {
          await auth.finish(u.searchParams);
          page(res, true);
        } catch {
          page(res, false);
        }
        return;
      }
      if (!consent) throw fail(403);
      res.setHeader("Access-Control-Allow-Origin", origin);
      if (req.method === "OPTIONS") {
        res.setHeader("Access-Control-Allow-Methods", "POST");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type,X-Figure-Studio");
        res.setHeader("Access-Control-Allow-Private-Network", "true");
        res.writeHead(204).end();
        return;
      }
      if (
        req.method !== "POST" ||
        req.headers["x-figure-studio"] !== (desktop?.key ?? "1") ||
        req.headers["content-type"]?.split(";")[0]?.trim() !== "application/json"
      )
        throw fail(403);
      const {attempt, account, model, request, output = "auto"} = await payload(req);
      if (
        (account !== undefined && typeof account !== "string") ||
        (attempt !== undefined && typeof attempt !== "string")
      )
        throw fail();
      const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(210000)]);
      switch (u.pathname) {
        case "/status":
          send({...auth.status(origin, attempt), imageQuery: true, structured: true, imageNotes: true});
          return;
        case "/login":
          send(auth.start(origin, account, port));
          return;
        case "/cancel":
          auth.cancel(origin, attempt);
          send({});
          return;
        case "/logout":
          send(await auth.signOut(origin, account));
          return;
        case "/welcome":
          await auth.welcome(origin, account);
          send({});
          return;
        case "/models": {
          if (!account) throw fail();
          const result = await auth.authorized(origin, account, signal, (headers, signal) =>
            net(service + "/models", {headers, signal, redirect: "error"}),
          );
          await checkResponse(result);
          send({models: parseModels(await result.json(), true)});
          return;
        }
        case "/draw": {
          if (!account || !validModel(model) || !validModelRequest(request) || !outputModes.includes(output))
            throw fail();
          const body = JSON.stringify(requestBody(model, request, "responses", true, outputMode(model, output, true)));
          const result = await auth.authorized(origin, account, signal, (headers, signal) =>
            net(service + "/responses", {
              method: "POST",
              signal,
              redirect: "error",
              headers: {...headers, "Content-Type": "application/json"},
              body,
            }),
          );
          await checkResponse(result);
          res.setHeader("Content-Type", "application/x-ndjson;charset=utf-8");
          let tick = 0;
          const data = await readCompletion(
            result,
            "responses",
            (characters) => {
              if (Date.now() - tick < 150 || res.destroyed) return;
              res.write(JSON.stringify({characters}) + "\n");
              tick = Date.now();
            },
            true,
          );
          send({data});
          return;
        }
        default:
          throw fail(404);
      }
    } catch (e) {
      if (res.destroyed || res.writableEnded) return;
      const error =
        e instanceof ProviderError
          ? e
          : new ProviderError("unavailable", "이 기기에서 ChatGPT 요청을 완료하지 못했습니다.", 503);
      if (!res.headersSent) res.statusCode = error.status || 502;
      send({error: {kind: error.kind, message: error.message}});
    }
  });
}
