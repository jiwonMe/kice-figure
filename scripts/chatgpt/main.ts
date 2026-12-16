import {accountManager} from "./account.js";
import {companion} from "./server.js";
import {localStudio, hostedStudio} from "../../src/assistant/protocol.js";
const {hostname, port} = new URL(localStudio);
try {
  const server = companion(await accountManager());
  server.on("error", (e: NodeJS.ErrnoException) => {
    console.error(
      e.code === "EADDRINUSE"
        ? "연결 프로그램이 이미 실행 중이거나 포트를 사용할 수 없습니다."
        : "로컬 연결 프로그램을 시작하지 못했습니다.",
    );
    process.exitCode = 1;
  });
  server.listen(Number(port), hostname, () => {
    console.log(
      "✦ KICE Figure Studio · ChatGPT 연결 준비 완료\n" +
        hostedStudio +
        "/editor 에서 AI 도구를 열어 계정을 연결하세요.\n이 터미널을 열어 두세요. 종료하려면 Ctrl+C를 누르세요.",
    );
  });
} catch {
  console.error("ChatGPT 연결 정보를 이 기기에서 열 수 없습니다. 홈 폴더의 쓰기 권한과 Node.js 버전을 확인하세요.");
  process.exitCode = 1;
}
