import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {extname, join} from "node:path";

export const scheme = "figure-studio";
export const origin = scheme + "://app";
export function ownPage(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === scheme + ":" && u.host === "app" && !u.username && !u.password &&
      ["/", "/editor", "/editor/"].includes(u.pathname);
  } catch { return false; }
}
const types: Record<string, string> = {
  ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg",
  ".woff": "font/woff", ".woff2": "font/woff2", ".otf": "font/otf", ".ttf": "font/ttf", ".txt": "text/plain",
  ".wasm": "application/wasm",
};

export async function assets(root: string) {
  const html = await readFile(join(root, "index.html"), "utf8");
  // Inline scripts are limited to the exact startup code produced by Vite.
  const hashes = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => "'sha256-" + createHash("sha256").update(m[1]).digest("base64") + "'");
  const policy = [
    "default-src 'none'", "script-src 'self' " + hashes.join(" "),
    "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
    "img-src 'self' blob: data:", "connect-src 'self' blob: data: https: http://127.0.0.1:* http://localhost:*",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
  ].join("; ");
  return async (request: Request) => {
    const missing = () => new Response(null, {status: 404});
    try {
      if (request.method !== "GET" || !request.url.startsWith(origin + "/")) return missing();
      const headers = {"X-Content-Type-Options": "nosniff", "Content-Security-Policy": policy};
      if (ownPage(request.url)) return new Response(html, {headers: {...headers, "Content-Type": "text/html; charset=utf-8"}});
      const path = decodeURIComponent(new URL(request.url).pathname.slice(1));
      const type = types[extname(path).toLowerCase()];
      if (!type || path.split("/").some(part => !part || /[. ]$|[\\:\x00]/.test(part))) return missing();
      const bytes = await readFile(join(root, path));
      return new Response(bytes, {headers: {...headers, "Content-Type": type}});
    } catch { return missing(); }
  };
}
