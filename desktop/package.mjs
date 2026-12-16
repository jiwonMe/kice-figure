import {readFile, writeFile, mkdir} from "node:fs/promises";
import {join, resolve} from "node:path";
import {parseArgs} from "node:util";
import {build, Platform, Arch} from "electron-builder";
import {Resvg} from "@resvg/resvg-js";
import {macIdentity, testWindowsCertificate, verifyMac, verifyWindowsRelease} from "./signing.mjs";
import pkg from "./package.json" with {type: "json"};

const {values, positionals} = parseArgs({allowPositionals: true, options: {
  release: {type: "boolean"}, "test-sign": {type: "boolean"}, dir: {type: "boolean"},
}});
const mac = positionals[0] === "mac";
const test = !!values["test-sign"];
const release = !!values.release;
if (positionals.length !== 1 || (!mac && positionals[0] !== "win") || (test && release))
  throw Error("Usage: node desktop/package.mjs mac|win [--test-sign | --release] [--dir]");
if (mac && process.platform !== "darwin") throw Error("macOS packages must be built on macOS.");
if (!mac && release && !process.env.WIN_CSC_LINK && !process.env.WIN_CSC_SHA1)
  throw Error("Configure WIN_CSC_LINK or WIN_CSC_SHA1 for Windows release signing.");
if (!release) {
  // Never auto-import a distributor's private key into a local/test build.
  for (const key of ["CSC_LINK", "CSC_KEY_PASSWORD", "WIN_CSC_LINK", "WIN_CSC_KEY_PASSWORD"]) delete process.env[key];
}
const projectDir = import.meta.dirname;
const dist = resolve(projectDir, "../dist");
const output = resolve(projectDir, "../release", release ? "signed" : test ? "test" : "local");
const icon = join(dist, "icon.png");
const entitlements = join(projectDir, "entitlements.plist");
const suffix = release ? "" : test ? "-test" : "-local";
const name = "Figure-Studio-" + pkg.version;
await mkdir(output, {recursive: true});
await writeFile(icon, new Resvg(await readFile(join(projectDir, "icon.svg"))).render().asPng());
const targets = mac
  ? Platform.MAC.createTarget(values.dir ? "dir" : "dmg", Arch.universal)
  : Platform.WINDOWS.createTarget(values.dir ? "dir" : "nsis", Arch.x64, Arch.arm64);
const config = {
  appId: "me.jiwon.figurestudio", productName: pkg.productName, electronVersion: pkg.devDependencies.electron,
  directories: {app: join(dist, "desktop"), output},
  files: ["main.cjs", "preload.cjs", "package.json", "editor/**/*"],
  extraResources: [{from: join(dist, "mcp"), to: "mcp", filter: [
    "server.mjs", "renderer.mjs", "resvg.wasm", "figure-v1.schema.json", "library.json.gz", "art/*.json.gz",
    "Pretendard-Regular.otf", "FigureStudioSymbols.ttf", "*.txt", "*.md",
  ]}],
  electronLanguages: ["ko", "en", "en-US"], npmRebuild: false, asar: true, publish: null,
  electronFuses: {
    // The same binary runs the local stdio server with ELECTRON_RUN_AS_NODE=1.
    runAsNode: true, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false,
    onlyLoadAppFromAsar: true, enableEmbeddedAsarIntegrityValidation: true,
  },
  forceCodeSigning: test || release,
  toolsets: {winCodeSign: "1.1.0", nsis: "1.2.1"},
  mac: {
    icon, category: "public.app-category.education", artifactName: name + "-mac-universal" + suffix + ".dmg",
    identity: mac ? macIdentity(release, test) : null, type: test ? "development" : "distribution",
    hardenedRuntime: test || release, entitlements, entitlementsInherit: entitlements, notarize: release,
  },
  dmg: {sign: release, writeUpdateInfo: false},
  win: {
    icon, signExecutable: test || release,
    signtoolOptions: {signingHashAlgorithms: ["sha256"], ...(release && {certificateSha1: process.env.WIN_CSC_SHA1})},
  },
  nsis: {
    artifactName: name + "-windows-x64-arm64" + suffix + ".exe",
    oneClick: false, allowToChangeInstallationDirectory: true, perMachine: false,
    installerLanguages: ["ko_KR", "en_US"], createDesktopShortcut: true,
  },
};
const pack = sign => {
  if (sign) config.win.signtoolOptions.sign = sign;
  return build({projectDir, config, targets, publish: "never"});
};
if (!mac && test) await testWindowsCertificate(output, pack);
else await pack();
if (mac && (test || release)) {
  await verifyMac(join(output, "mac-universal", pkg.productName + ".app"),
    !values.dir && join(output, config.mac.artifactName), config.mac.identity, release, output);
} else if (!mac && release) {
  for (const folder of ["win-unpacked", "win-arm64-unpacked"])
    verifyWindowsRelease(join(output, folder, pkg.productName + ".exe"));
  if (!values.dir) verifyWindowsRelease(join(output, config.nsis.artifactName));
}
