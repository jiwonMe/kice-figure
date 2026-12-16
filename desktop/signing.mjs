import {execFileSync, spawnSync} from "node:child_process";
import {randomBytes, X509Certificate} from "node:crypto";
import {mkdtemp, readFile, rename, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {notarize} from "@electron/notarize";

// Local testing only. Use a new key per build and never import it into a trust store.
// The public .cer is the only certificate file retained with the installers.
export async function testWindowsCertificate(output, build) {
  const dir = await mkdtemp(join(tmpdir(), "figure-sign-"));
  const pem = join(dir, "test.pem");
  const pfx = join(dir, "test.pfx");
  const password = randomBytes(32).toString("base64url");
  const env = {...process.env, STUDIO_TEST_PASSWORD: password};
  const openssl = (...args) => execFileSync("openssl", args, {env, stdio: "pipe"});
  let key;
  try {
    await writeFile(join(dir, "sign.cnf"), [
      "[req]", "distinguished_name=dn", "prompt=no", "x509_extensions=usage",
      "[dn]", "CN=Figure Studio Local Test Only", "[usage]", "basicConstraints=critical,CA:FALSE",
      "keyUsage=critical,digitalSignature", "extendedKeyUsage=codeSigning", "subjectKeyIdentifier=hash",
    ].join("\n"));
    key = openssl("req", "-new", "-x509", "-newkey", "rsa:3072", "-sha256", "-days", "90", "-config", join(dir, "sign.cnf"),
      "-nodes", "-keyout", "-", "-out", pem);
    process.env.ELECTRON_BUILDER_OFFLINE = "true";
    if (process.platform === "win32") {
      execFileSync("openssl", ["pkcs12", "-export", "-out", pfx, "-passout", "env:STUDIO_TEST_PASSWORD"],
        {env, input: Buffer.concat([key, await readFile(pem)]), stdio: "pipe"});
      process.env.WIN_CSC_LINK = pfx;
      process.env.WIN_CSC_KEY_PASSWORD = password;
      await build();
    } else {
      // Avoid interactive PKCS#12 prompts on headless macOS builders. The
      // signing key travels directly to the signing tool on its stdin.
      await build(async ({path}) => {
        const signed = path + ".signed";
        try {
          execFileSync("osslsigncode", ["sign", "-certs", pem, "-key", "/dev/stdin",
            "-h", "sha256", "-n", "Figure Studio (local test)", "-in", path, "-out", signed],
            {input: key, stdio: "pipe"});
          execFileSync("osslsigncode", ["verify", "-CAfile", pem, "-in", signed], {stdio: "pipe"});
          await rename(signed, path);
        } finally { await rm(signed, {force: true}); }
      });
    }
    const cert = new X509Certificate(await readFile(pem));
    await writeFile(join(output, "Figure-Studio-Windows-Test.cer"), cert.raw);
    console.log("Local test certificate SHA-256", cert.fingerprint256);
  } finally {
    key?.fill(0);
    delete process.env.WIN_CSC_LINK;
    delete process.env.WIN_CSC_KEY_PASSWORD;
    await rm(dir, {recursive: true, force: true});
  }
}

export function macIdentity(release, test) {
  if (!test && !release) return "-";
  const lines = execFileSync("security", ["find-identity", "-v", "-p", "codesigning"], {encoding: "utf8"}).split("\n");
  const type = release ? "Developer ID Application" : "Apple Development";
  const matches = lines.filter(line => line.includes('"' + type + ':') &&
    (!process.env.CSC_NAME || line.includes(process.env.CSC_NAME)));
  if (release) notaryCredentials();
  if (release && process.env.CSC_LINK) return process.env.CSC_NAME;
  if (matches.length !== 1) throw Error("Select one " + type + " certificate in the keychain with CSC_NAME.");
  return matches[0].match(/\b[0-9A-F]{40}\b/)[0];
}

function notaryCredentials() {
  const env = process.env;
  if (env.APPLE_ID && env.APPLE_APP_SPECIFIC_PASSWORD && env.APPLE_TEAM_ID)
    return {appleId: env.APPLE_ID, appleIdPassword: env.APPLE_APP_SPECIFIC_PASSWORD, teamId: env.APPLE_TEAM_ID};
  if (env.APPLE_API_KEY && env.APPLE_API_KEY_ID && env.APPLE_API_ISSUER)
    return {appleApiKey: env.APPLE_API_KEY, appleApiKeyId: env.APPLE_API_KEY_ID, appleApiIssuer: env.APPLE_API_ISSUER};
  if (env.APPLE_KEYCHAIN_PROFILE) return {keychainProfile: env.APPLE_KEYCHAIN_PROFILE, keychain: env.APPLE_KEYCHAIN};
  throw Error("Release needs notarization credentials. Configure APPLE_KEYCHAIN_PROFILE or Apple API credentials.");
}

export async function verifyMac(app, dmg, identity, release, output) {
  const run = (command, ...args) => execFileSync(command, args, {stdio: "pipe"});
  const verify = file => {
    run("codesign", "--verify", "--strict", "--deep", file);
    const {stderr} = spawnSync("codesign", ["-dv", "--verbose=4", file], {encoding: "utf8"});
    const expected = release ? "Developer ID Application:" : "Apple Development:";
    if (!stderr?.includes("Authority=" + expected)) throw Error("Unexpected signing identity for " + file);
  };
  verify(app);
  if (release) run("xcrun", "stapler", "validate", app);
  else {
    const dir = await mkdtemp(join(tmpdir(), "figure-identity-"));
    try {
      run("codesign", "-d", "--extract-certificates=" + join(dir, "cert"), app);
      await writeFile(join(output, "Figure-Studio-Mac-Development.cer"), await readFile(join(dir, "cert0")));
    } finally { await rm(dir, {recursive: true, force: true}); }
  }
  if (!dmg) return;
  if (!release) run("codesign", "--sign", identity, "--timestamp=none", dmg);
  verify(dmg);
  if (release) {
    await notarize({appPath: dmg, ...notaryCredentials()});
    run("xcrun", "stapler", "validate", dmg);
  }
  run("hdiutil", "verify", dmg);
}

export function verifyWindowsRelease(file) {
  if (process.platform === "win32") {
    execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
      'if ((Get-AuthenticodeSignature -LiteralPath $env:STUDIO_VERIFY_PATH).Status -ne "Valid") { exit 1 }'],
    {env: {...process.env, STUDIO_VERIFY_PATH: file}});
  } else {
    execFileSync("osslsigncode", ["verify", "-in", file], {stdio: "pipe"});
  }
}
