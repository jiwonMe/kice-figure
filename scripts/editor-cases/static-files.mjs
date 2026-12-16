import path from "node:path";
import fs from "node:fs";
import {chromium, webkit} from "playwright";

export function launchEditorBrowser() {
  const engine = process.env.EDITOR_BROWSER || "chromium";
  if (engine === "chromium") return chromium.launch();
  if (engine === "webkit") return webkit.launch();
  throw new Error(`Unsupported EDITOR_BROWSER: ${engine}`);
}

// Resolve the production build locally, including fonts and workers. Never
// let browser tests depend on a running server or a live external origin.
export async function serveEditor(context, directory, name) {
  await context.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    // WebKit routes local object URLs through the inspector too. Let the
    // browser decode files created by the editor's own page in memory.
    if (u.protocol === "blob:" && (u.origin === "http://figure.test" || u.origin === "https://figure.test"))
      return route.continue();
    if (u.hostname === "fonts.googleapis.com") return route.fulfill({contentType: "text/css", body: ""});
    // Simulate the production origin entirely on disk. Never contact the live
    // application or the analytics service from the browser suite.
    if (name === "usageAnalytics" && u.origin === "https://kice-figure.vercel.app") {
      if (u.pathname === "/_vercel/insights/script.js")
        return route.fulfill({contentType: "text/javascript", body: "/* inspect the SDK queue */"});
    } else if (u.hostname !== "figure.test") return route.abort();
    const file = path.resolve(
      directory,
      ["/", "/editor", "/editor/"].includes(u.pathname) ? "index.html" : decodeURIComponent(u.pathname.slice(1)),
    );
    if (!file.startsWith(directory + path.sep) || !fs.existsSync(file)) return route.abort();
    await route.fulfill({path: file});
  });
}
