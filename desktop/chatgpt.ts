import { t } from "../src/i18n/index";
import {app, safeStorage, shell} from "electron";
import {randomBytes} from "node:crypto";
import {once} from "node:events";
import {join} from "node:path";
import {accountManager, privateStore} from "../scripts/chatgpt/account.js";
import {companion} from "../scripts/chatgpt/server.js";
import {origin} from "./protocol.js";

async function start() {
  if (!await safeStorage.isAsyncEncryptionAvailable()) throw Error(t('기기의 로그인 정보 저장소를 사용할 수 없습니다.'));
  const store = privateStore(join(app.getPath("userData"), "ChatGPT"), {
    encrypt: text => safeStorage.encryptStringAsync(text),
    decrypt: async bytes => (await safeStorage.decryptStringAsync(bytes)).result,
  });
  const auth = await accountManager(store);
  const key = randomBytes(32).toString("base64url");
  const server = companion(auth, fetch, {origin, key});
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw Error(t('내장 연결 프로그램을 시작할 수 없습니다.'));
  }
  const base = "http://127.0.0.1:" + address.port;
  return {
    endpoint: {base, key},
    login(attempt: string) {
      if (typeof attempt !== "string" || !/^[\w-]{1,160}$/.test(attempt) ||
          auth.status(origin, attempt).login !== "pending") throw Error(t('잘못된 로그인 요청입니다.'));
      return shell.openExternal(base + "/start/" + attempt);
    },
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}

// Start only for a ChatGPT operation. Concurrent panels share one listener,
// and an unavailable keychain or bind failure can be retried from settings.
let running: ReturnType<typeof start> | undefined;
export function chatGPT() {
  if (!running) {
    const opening = start();
    running = opening;
    void opening.catch(() => { if (running === opening) running = undefined; });
  }
  return running;
}

export function stopChatGPT() {
  const previous = running;
  running = undefined;
  void previous?.then(service => service.close(), () => {});
}
